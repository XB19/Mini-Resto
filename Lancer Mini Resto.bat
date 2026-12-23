@echo off
rem Ouvre le logiciel du mini resto (aucune connexion internet necessaire).
cd /d "%~dp0backend"
set URL=http://127.0.0.1:8080

call :verifier
if %errorlevel%==0 goto ouvrir

echo Demarrage du logiciel, patientez...
start "Mini resto - serveur" /min javaw -jar "%~dp0backend\target\miniresto-0.0.1-SNAPSHOT.jar"
for /l %%i in (1,1,60) do (
  call :verifier
  if not errorlevel 1 goto ouvrir
  timeout /t 1 /nobreak >nul
)
echo Le logiciel n'a pas pu demarrer. Verifiez que PostgreSQL est bien lance.
pause
exit /b 1

:ouvrir
start "" msedge --app=%URL%/?v=%RANDOM%%RANDOM% --start-maximized 2>nul || start "" %URL%/?v=%RANDOM%
exit /b 0

:verifier
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing %URL%/api/etat -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
exit /b %errorlevel%
