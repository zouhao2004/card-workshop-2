# 构建并组装发布包：release\卡牌工坊2.0
# 用法：powershell -NoProfile -ExecutionPolicy Bypass -File scripts\build-release.ps1 [-SkipBuild]
param([switch]$SkipBuild)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$appDir = Join-Path $root 'app'
$releaseDir = Join-Path (Join-Path $root 'release') '卡牌工坊2.0'
$docsDir = Join-Path $root 'docs\06-用户文档'
$launcherDir = Join-Path $root 'launcher'
$nodeDir = Join-Path $root '.tools\node\node-v26.15.1-win-x64'
if (Test-Path -LiteralPath $nodeDir) {
    $env:Path = "$nodeDir;$env:Path"
}

if (-not $SkipBuild) {
    Push-Location $appDir
    try {
        & npm run lint
        if ($LASTEXITCODE -ne 0) { throw 'lint 未通过' }
        & npm run build
        if ($LASTEXITCODE -ne 0) { throw 'npm run build 失败' }
    } finally {
        Pop-Location
    }
}

$required = @(
    (Join-Path $appDir 'dist\index.html'),
    (Join-Path $launcherDir '启动卡牌工坊.bat'),
    (Join-Path $launcherDir 'serve.ps1'),
    (Join-Path $docsDir '使用说明.txt'),
    (Join-Path $docsDir '用户手册.md'),
    (Join-Path $docsDir '发布说明.md'),
    (Join-Path $docsDir '第三方许可与修改声明.md'),
    (Join-Path $docsDir '构建说明.txt'),
    (Join-Path $appDir 'LICENSE'),
    (Join-Path $appDir 'index.html'),
    (Join-Path $appDir 'package.json'),
    (Join-Path $appDir 'package-lock.json'),
    (Join-Path $appDir 'vite.config.js'),
    (Join-Path $appDir 'eslint.config.js'),
    (Join-Path $appDir 'src'),
    (Join-Path $appDir 'public')
)
foreach ($item in $required) {
    if (-not (Test-Path -LiteralPath $item)) { throw "缺少发布所需文件：$item" }
}

if (Test-Path -LiteralPath $releaseDir) {
    Remove-Item -LiteralPath $releaseDir -Recurse -Force
}
New-Item -ItemType Directory -Path $releaseDir -Force | Out-Null

Copy-Item -LiteralPath (Join-Path $appDir 'dist') -Destination (Join-Path $releaseDir 'dist') -Recurse
Copy-Item -LiteralPath (Join-Path $launcherDir '启动卡牌工坊.bat') -Destination $releaseDir
Copy-Item -LiteralPath (Join-Path $launcherDir 'serve.ps1') -Destination $releaseDir
foreach ($f in @('使用说明.txt', '用户手册.md', '发布说明.md')) {
    Copy-Item -LiteralPath (Join-Path $docsDir $f) -Destination $releaseDir
}

$noticeDir = Join-Path $releaseDir '许可与声明'
New-Item -ItemType Directory -Path $noticeDir -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $appDir 'LICENSE') -Destination (Join-Path $noticeDir 'LICENSE-GPL-3.0.txt')
Copy-Item -LiteralPath (Join-Path $docsDir '第三方许可与修改声明.md') -Destination $noticeDir

$srcDir = Join-Path $releaseDir '源码'
New-Item -ItemType Directory -Path $srcDir -Force | Out-Null
foreach ($d in @('src', 'public')) {
    Copy-Item -LiteralPath (Join-Path $appDir $d) -Destination (Join-Path $srcDir $d) -Recurse
}
foreach ($f in @('index.html', 'package.json', 'package-lock.json', 'vite.config.js', 'eslint.config.js', 'LICENSE')) {
    Copy-Item -LiteralPath (Join-Path $appDir $f) -Destination $srcDir
}
Copy-Item -LiteralPath (Join-Path $docsDir '构建说明.txt') -Destination $srcDir

$stat = Get-ChildItem -LiteralPath $releaseDir -Recurse -File | Measure-Object -Property Length -Sum
Write-Host ''
Write-Host ("发布包已生成：{0}" -f $releaseDir)
Write-Host ("文件数：{0}，总大小：{1:N1} MB" -f $stat.Count, ($stat.Sum / 1MB))
