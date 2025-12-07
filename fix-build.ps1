# Fix script for unfaked-mobile build issues

Write-Host "🔧 Nettoyage des caches Gradle..." -ForegroundColor Cyan
cd "c:\Users\tsanta kyle\Desktop\PROJETS\unfaked-mobile\android"
Remove-Item -Recurse -Force .gradle, build, "app\build", ".gradle" -ErrorAction SilentlyContinue

Write-Host "📦 Réinstallation des dépendances NPM..." -ForegroundColor Cyan
cd "c:\Users\tsanta kyle\Desktop\PROJETS\unfaked-mobile"
npm install

Write-Host "🏗️  Relance du build..." -ForegroundColor Cyan
cd "c:\Users\tsanta kyle\Desktop\PROJETS\unfaked-mobile\android"
.\gradlew clean
.\gradlew build --no-daemon --info

Write-Host "✅ Build terminé!" -ForegroundColor Green
