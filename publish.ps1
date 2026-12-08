$ErrorActionPreference = "Stop"
Set-Location -Path $PSScriptRoot
$repo = "https://github.com/temmiemanz/Illegal_Chess.git"
if (-not (Test-Path ".git")) {
    git init | Out-Null
    git branch -M main
    git remote add origin $repo
}
if (-not (git config user.email)) { git config user.email "temmiemanz@users.noreply.github.com" }
if (-not (git config user.name)) { git config user.name "temmiemanz" }
git add -A
if (git status --porcelain) {
    git commit -m ("Update " + (Get-Date -Format "yyyy-MM-dd HH:mm")) | Out-Null
    Write-Host "Committed changes."
} else {
    Write-Host "No changes to commit."
}
git push -u origin main
Write-Host ""
Write-Host "Pushed to https://github.com/temmiemanz/Illegal_Chess"
