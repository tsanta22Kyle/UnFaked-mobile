@echo off
REM Configuration automatique pour UnFake Mobile

REM Définir ANDROID_HOME
set ANDROID_HOME=C:\Users\tsanta kyle\AppData\Local\Android\Sdk

REM Définir JAVA_HOME
for /f "tokens=*" %%i in ('where java') do (
    for /f "tokens=*" %%j in ('cd %%~dpi.. ^& cd') do (
        set JAVA_HOME=%%j
    )
)

REM Ajouter au PATH
set PATH=%ANDROID_HOME%\platform-tools;%ANDROID_HOME%\tools;%PATH%

REM Vérifier les outils
echo ✓ ANDROID_HOME=%ANDROID_HOME%
echo ✓ JAVA_HOME=%JAVA_HOME%

REM Relancer Expo
cd "c:\Users\tsanta kyle\Desktop\PROJETS\unfaked-mobile"
npx expo run:android
