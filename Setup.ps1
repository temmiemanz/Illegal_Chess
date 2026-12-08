$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot
$owner = "temmiemanz"
$name = "Illegal_Chess"

function Refresh-Path {
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "Installing Git..."
    winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements
    Refresh-Path
}
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host "Installing GitHub CLI..."
    winget install --id GitHub.cli -e --silent --accept-package-agreements --accept-source-agreements
    Refresh-Path
}

gh auth status 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Sign in to GitHub in the browser that opens..."
    gh auth login --hostname github.com --git-protocol https --web
}
gh auth setup-git

if (-not (Test-Path ".git")) {
    git init | Out-Null
}
git branch -M main
git config user.name $owner
git config user.email "$owner@users.noreply.github.com"
git add -A
if (git status --porcelain) {
    git commit -m "Update" | Out-Null
}

$exists = $true
gh repo view "$owner/$name" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { $exists = $false }

if (-not $exists) {
    Write-Host "Creating repo..."
    gh repo create "$owner/$name" --public --source . --remote origin --push
} else {
    git remote remove origin 2>$null
    git remote add origin "https://github.com/$owner/$name.git"
    git push -u origin main
}

Write-Host "Turning on GitHub Pages..."
gh api -X POST "repos/$owner/$name/pages" -f "source[branch]=main" -f "source[path]=/" 2>$null | Out-Null

Write-Host ""
Write-Host "Done."
Write-Host "Repo: https://github.com/$owner/$name"
Write-Host "Site: https://$owner.github.io/$name/  (live in about a minute)"
