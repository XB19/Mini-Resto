@echo off
rem Reconstruit l'interface React puis le serveur Spring Boot (a faire apres une modification du code).
cd /d "%~dp0frontend"
call npm install || goto erreur
call npm run build || goto erreur
cd /d "%~dp0backend"
call mvnw.cmd -q -DskipTests package || goto erreur
echo Construction terminee : backend\target\miniresto-0.0.1-SNAPSHOT.jar
pause
exit /b 0
:erreur
echo La construction a echoue.
pause
exit /b 1
