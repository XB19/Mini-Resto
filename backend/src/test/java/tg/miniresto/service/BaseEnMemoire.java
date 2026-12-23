package tg.miniresto.service;

import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.springframework.data.jpa.repository.Query;

import java.lang.reflect.*;
import java.time.LocalDate;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Remplace PostgreSQL dans les tests : garde les lignes en mémoire et exécute les requêtes @Query simples des
 * dépôts (comparaisons, between, and/or, sum, min, max). Une requête inconnue fait échouer le test.
 */
final class BaseEnMemoire implements InvocationHandler {
    private final Class<?> entite;
    private final List<Object> lignes = new ArrayList<>();
    private long suivant = 1;

    private BaseEnMemoire(Class<?> depot) {
        entite = (Class<?>) ((ParameterizedType) depot.getGenericInterfaces()[0]).getActualTypeArguments()[0];
    }

    static <T> T de(Class<T> depot) {
        return depot.cast(Proxy.newProxyInstance(depot.getClassLoader(), new Class<?>[]{depot}, new BaseEnMemoire(depot)));
    }

    private static Object lire(Object ligne, String champ) {
        try { return ligne.getClass().getField(champ).get(ligne); }
        catch (ReflectiveOperationException e) { throw new IllegalStateException(e); }
    }

    private Object cle(Object ligne) { return lire(ligne, champCle().getName()); }

    private Field champCle() {
        return Arrays.stream(entite.getFields()).filter(f -> f.isAnnotationPresent(Id.class)).findFirst().orElseThrow();
    }

    // ---------- Requêtes ----------

    private static Object valeur(Object ligne, String t, Object[] args) {
        if (t.startsWith("?")) return args[Integer.parseInt(t.substring(1)) - 1];
        if (t.equals("true") || t.equals("false")) return Boolean.valueOf(t);
        if (t.startsWith("'")) return t.substring(1, t.length() - 1);
        return lire(ligne, t.substring(t.indexOf('.') + 1));
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static int comparer(Object a, Object b) {
        Object x = a instanceof Integer i ? (Object) i.longValue() : a;
        Object y = b instanceof Integer i ? (Object) i.longValue() : b;
        return ((Comparable) x).compareTo(y);
    }

    private static final Pattern ENTRE = Pattern.compile("^(\\S+) between (\\S+) and (\\S+)(?: and (.*))?$");
    private static final Pattern SIMPLE = Pattern.compile("(\\S+) (=|<=|>=|<|>) (\\S+)");
    private static final Pattern CALCUL = Pattern.compile("(coalesce\\(sum|min|max)\\(\\w+\\.(\\w+)\\)(,0\\))?");

    private static boolean verifie(Object ligne, String condition, Object[] args) {
        String c = condition.trim();
        if (c.startsWith("(")) {
            int fin = c.indexOf(')');
            boolean ou = Arrays.stream(c.substring(1, fin).split(" or ")).anyMatch(p -> verifie(ligne, p, args));
            String suite = c.substring(fin + 1).trim();
            return ou && (suite.isEmpty() || verifie(ligne, suite.substring(4), args));
        }
        Matcher e = ENTRE.matcher(c);
        if (e.matches()) {
            Object v = valeur(ligne, e.group(1), args);
            return v != null && comparer(v, valeur(ligne, e.group(2), args)) >= 0 && comparer(v, valeur(ligne, e.group(3), args)) <= 0
                    && (e.group(4) == null || verifie(ligne, e.group(4), args));
        }
        int et = c.indexOf(" and ");
        String premiere = et < 0 ? c : c.substring(0, et);
        return verifieSimple(ligne, premiere, args) && (et < 0 || verifie(ligne, c.substring(et + 5), args));
    }

    private static boolean verifieSimple(Object ligne, String c, Object[] args) {
        if (c.endsWith(" is not null")) return valeur(ligne, c.replace(" is not null", ""), args) != null;
        Matcher m = SIMPLE.matcher(c);
        if (!m.matches()) throw new IllegalStateException("Condition non prévue : " + c);
        Object x = valeur(ligne, m.group(1), args), y = valeur(ligne, m.group(3), args);
        if (x == null || y == null) return false;
        int k = comparer(x, y);
        return switch (m.group(2)) {
            case "=" -> k == 0;
            case "<=" -> k <= 0;
            case ">=" -> k >= 0;
            case "<" -> k < 0;
            default -> k > 0;
        };
    }

    private static List<Object> trier(List<Object> l, String ordre) {
        Comparator<Object> c = (a, b) -> 0;
        for (String p : ordre.split(",")) {
            String[] mots = p.trim().split(" ");
            String champ = mots[0].substring(mots[0].indexOf('.') + 1);
            Comparator<Object> k = (a, b) -> comparer(lire(a, champ), lire(b, champ));
            c = c.thenComparing(mots.length > 1 && mots[1].equals("desc") ? k.reversed() : k);
        }
        l.sort(c);
        return l;
    }

    private Object requete(String q, Object[] args) {
        int ou = q.indexOf(" where "), ordre = q.indexOf(" order by ");
        String condition = q.substring(ou + 7, ordre < 0 ? q.length() : ordre);
        List<Object> r = new ArrayList<>(lignes.stream().filter(l -> verifie(l, condition, args)).toList());
        if (ordre > 0) trier(r, q.substring(ordre + 10));
        String choix = q.substring(7, q.indexOf(" from "));
        Matcher m = CALCUL.matcher(choix);
        if (!m.matches()) {
            if (!choix.matches("\\w")) throw new IllegalStateException("Sélection non prévue : " + choix);
            return r;
        }
        if (m.group(1).startsWith("coalesce")) return r.stream().mapToLong(l -> ((Number) lire(l, m.group(2))).longValue()).sum();
        var dates = r.stream().map(l -> (LocalDate) lire(l, m.group(2)));
        return (m.group(1).equals("min") ? dates.min(Comparator.naturalOrder()) : dates.max(Comparator.naturalOrder())).orElse(null);
    }

    // ---------- Méthodes des dépôts ----------

    @Override
    public Object invoke(Object proxy, Method m, Object[] a) throws Throwable {
        Query q = m.getAnnotation(Query.class);
        if (q != null) return requete(q.value(), a);
        return switch (m.getName()) {
            case "save" -> enregistrer(a[0]);
            case "delete" -> { lignes.remove(a[0]); yield null; }
            case "count" -> (long) lignes.size();
            case "findById" -> lignes.stream().filter(l -> cle(l).equals(a[0])).findFirst();
            case "existsById" -> lignes.stream().anyMatch(l -> cle(l).equals(a[0]));
            case "findAll", "findAllByOrderByIdAsc" -> new ArrayList<>(lignes);
            case "findAllByOrderByOrdreAscIdAsc" -> trier(new ArrayList<>(lignes), "x.ordre, x.id");
            case "findByActifTrueOrderByIdAsc" -> lignes.stream().filter(l -> (boolean) lire(l, "actif")).toList();
            case "findByDate" -> {
                List<Object> r = lignes.stream().filter(l -> lire(l, "date").equals(a[0])).toList();
                yield m.getReturnType() == Optional.class ? r.stream().findFirst() : r;
            }
            case "findByDateAndChargeFixeId" -> lignes.stream()
                    .filter(l -> lire(l, "date").equals(a[0]) && lire(l, "chargeFixeId").equals(a[1])).findFirst();
            case "findFirstByNomIgnoreCase" -> lignes.stream()
                    .filter(l -> ((String) lire(l, "nom")).equalsIgnoreCase((String) a[0])).findFirst();
            case "findTop200ByOrderByIdDesc" -> {
                List<Object> r = new ArrayList<>(lignes);
                Collections.reverse(r);
                yield r;
            }
            case "toString" -> "BaseEnMemoire(" + entite.getSimpleName() + ")";
            case "hashCode" -> System.identityHashCode(proxy);
            case "equals" -> proxy == a[0];
            default -> throw new IllegalStateException("Méthode non prévue : " + m.getName());
        };
    }

    private Object enregistrer(Object ligne) throws IllegalAccessException {
        Field cle = champCle();
        if (cle.get(ligne) == null) cle.set(ligne, suivant++);
        for (var unique : entite.getAnnotation(Table.class).uniqueConstraints()) {
            boolean doublon = lignes.stream().anyMatch(l -> l != ligne && Arrays.stream(unique.columnNames())
                    .map(c -> c.equals("charge_fixe_id") ? "chargeFixeId" : c)
                    .allMatch(c -> Objects.equals(lire(l, c), lire(ligne, c))));
            if (doublon) throw new IllegalStateException("Doublon dans " + entite.getSimpleName());
        }
        lignes.removeIf(l -> l != ligne && cle(l).equals(cle(ligne)));
        if (!lignes.contains(ligne)) lignes.add(ligne);
        return ligne;
    }
}
