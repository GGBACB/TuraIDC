# 本地一起起后端 + v4 前端，P0/P1 看页面用
# 用法：pwsh -File scripts/dev-local.ps1            （默认后端 8000、前端 3001）
#       pwsh -File scripts/dev-local.ps1 -FrontendPort 3010
param(
    [int]$BackendPort = 8000,
    [int]$FrontendPort = 3001,
    [string]$BackendDir = "../TuraIDC/backend"
)

$root = Split-Path -Parent $PSScriptRoot
$backend = Resolve-Path (Join-Path $root $BackendDir) -ErrorAction SilentlyContinue

if (-not $backend -or -not (Test-Path (Join-Path $backend "artisan"))) {
    Write-Error "没找到后端：$BackendDir（用 -BackendDir 指定）"
    exit 1
}

if (-not (Test-Path (Join-Path $backend "vendor/autoload.php"))) {
    Write-Warning "后端还没有 vendor/，先在 $backend 跑一次 composer install"
}

if (-not (Test-Path (Join-Path $backend ".env"))) {
    Write-Warning "后端还没有 .env，先按 05-P0交付说明.md 第七节填一份"
}

Write-Host "后端：http://127.0.0.1:$BackendPort/api"
Start-Process -FilePath "php" `
    -ArgumentList "artisan", "serve", "--host=127.0.0.1", "--port=$BackendPort" `
    -WorkingDirectory $backend

$env:API_PROXY_TARGET = "http://127.0.0.1:$BackendPort"

Write-Host "前端：http://localhost:$FrontendPort  （接口经 /dev-api 代理到上面那个后端）"
Start-Process -FilePath "node" `
    -ArgumentList "node_modules/vite/bin/vite.js", "--port", "$FrontendPort" `
    -WorkingDirectory $root

Write-Host "两个窗口起来后，浏览器打开上面那条前端地址即可；关掉窗口即停止。"