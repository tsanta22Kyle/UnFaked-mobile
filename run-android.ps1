# Configuration automatique pour UnFake Mobile

# Définir ANDROID_HOME
$env:ANDROID_HOME = "C:\Users\tsanta kyle\AppData\Local\Android\Sdk"

# Définir JAVA_HOME
$javaPath = (Get-Command java -ErrorAction SilentlyContinue).Source
if ($javaPath) {
    $env:JAVA_HOME = Split-Path (Split-Path $javaPath)
}

# Ajouter au PATH
$env:PATH = "$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\tools;$env:PATH"

# Vérifier les outils
Write-Host "✓ ANDROID_HOME=$env:ANDROID_HOME" -ForegroundColor Green
Write-Host "✓ JAVA_HOME=$env:JAVA_HOME" -ForegroundColor Green

# Relancer Expo
cd "c:\Users\tsanta kyle\Desktop\PROJETS\unfaked-mobile"
npx expo run:android
