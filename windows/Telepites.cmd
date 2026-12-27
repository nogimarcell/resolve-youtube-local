@echo off
setlocal
set PYTHONUTF8=1
chcp 65001 >nul
cd /d "%~dp0"
echo YouTube Local - Windows telepito
echo Zarj be minden Resolve ablakot a telepites elott.
echo.
where py.exe >nul 2>nul
if not errorlevel 1 (
    py -3 "%~dp0install.py" %*
    goto done
)
where python.exe >nul 2>nul
if not errorlevel 1 (
    python "%~dp0install.py" %*
    goto done
)
echo Hianyzik a Python. Telepits 64 bites Python 3.12 vagy 3.13 verziot:
echo https://www.python.org/downloads/windows/
echo A telepitoben engedelyezd a Python launcher es az Add Python to PATH opciot.
:done
echo.
pause
endlocal
