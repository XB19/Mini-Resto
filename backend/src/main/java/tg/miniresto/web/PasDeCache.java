package tg.miniresto.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * La page principale et l'API ne sont jamais gardées en cache par le navigateur :
 * après une mise à jour du logiciel, la nouvelle interface s'affiche tout de suite.
 * Les fichiers /assets/ (nom unique à chaque version) peuvent être gardés.
 */
@Component
public class PasDeCache extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse rep, FilterChain chaine)
            throws ServletException, IOException {
        String uri = req.getRequestURI();
        if (uri.startsWith("/assets/")) {
            rep.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else {
            rep.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
        }
        chaine.doFilter(req, rep);
    }
}
