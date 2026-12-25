# 卡牌工坊 2.0 本地静态服务（仅监听 127.0.0.1，不依赖 Node / 联网）
# 用法：powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1 [-Port 17860] [-NoBrowser]
param(
    [int]$Port = 17860,
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot 'dist'
if (-not (Test-Path -LiteralPath (Join-Path $root 'index.html') -PathType Leaf)) {
    Write-Host "未找到页面文件：$root\index.html" -ForegroundColor Red
    Write-Host '请确认 serve.ps1 与 dist 文件夹位于同一目录。'
    exit 1
}
$rootFull = [System.IO.Path]::GetFullPath($root)

$mime = @{
    '.html'  = 'text/html; charset=utf-8'
    '.js'    = 'text/javascript; charset=utf-8'
    '.mjs'   = 'text/javascript; charset=utf-8'
    '.css'   = 'text/css; charset=utf-8'
    '.json'  = 'application/json; charset=utf-8'
    '.svg'   = 'image/svg+xml'
    '.png'   = 'image/png'
    '.jpg'   = 'image/jpeg'
    '.jpeg'  = 'image/jpeg'
    '.gif'   = 'image/gif'
    '.webp'  = 'image/webp'
    '.ico'   = 'image/x-icon'
    '.woff'  = 'font/woff'
    '.woff2' = 'font/woff2'
    '.ttf'   = 'font/ttf'
    '.otf'   = 'font/otf'
    '.txt'   = 'text/plain; charset=utf-8'
    '.map'   = 'application/json; charset=utf-8'
}

function Send-TextResponse {
    param($Response, [int]$Code, [string]$Text)
    try {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($Text)
        $Response.StatusCode = $Code
        $Response.ContentType = 'text/plain; charset=utf-8'
        $Response.ContentLength64 = $bytes.Length
        $Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } catch {
    }
    try { $Response.Close() } catch { }
}

function Test-ExistingApp {
    param([int]$ProbePort)
    try {
        $req = [System.Net.HttpWebRequest]::Create("http://127.0.0.1:$ProbePort/")
        $req.Timeout = 1500
        $req.ReadWriteTimeout = 1500
        $resp = $req.GetResponse()
        try {
            $sr = New-Object System.IO.StreamReader($resp.GetResponseStream(), [System.Text.Encoding]::UTF8)
            $html = $sr.ReadToEnd()
            return $html.Contains('卡牌工坊')
        } finally {
            $resp.Close()
        }
    } catch {
        return $false
    }
}

function Open-Browser {
    param([string]$TargetUrl)
    if ($NoBrowser) { return }
    try {
        Start-Process $TargetUrl
    } catch {
        Write-Host '未能自动打开浏览器，请手动在浏览器地址栏输入上方地址。' -ForegroundColor Yellow
    }
}

$listener = $null
$chosen = 0
for ($p = $Port; $p -lt ($Port + 20); $p++) {
    try {
        $candidate = New-Object System.Net.HttpListener
        $candidate.Prefixes.Add("http://127.0.0.1:$p/")
        $candidate.Start()
        $listener = $candidate
        $chosen = $p
        break
    } catch {
        if ($p -eq $Port -and (Test-ExistingApp $p)) {
            $runningUrl = "http://127.0.0.1:$p/"
            Write-Host ''
            Write-Host '检测到卡牌工坊 2.0 已在运行，直接打开浏览器。' -ForegroundColor Green
            Write-Host "访问地址：$runningUrl"
            Write-Host ''
            Open-Browser $runningUrl
            exit 0
        }
    }
}
if ($null -eq $listener -or $chosen -eq 0) {
    Write-Host "端口 $Port 到 $($Port + 19) 均被占用，无法启动本地服务。" -ForegroundColor Red
    Write-Host '请关闭占用端口的程序后重试。'
    exit 1
}

$url = "http://127.0.0.1:$chosen/"
Write-Host ''
Write-Host '卡牌工坊 2.0 已在本机启动' -ForegroundColor Green
Write-Host "访问地址：$url"
Write-Host '请保持本窗口打开；关闭本窗口或按 Ctrl+C 即可停止服务。'
Write-Host '（服务只监听本机 127.0.0.1，不联网、不上传任何数据）'
if ($chosen -ne $Port) {
    Write-Host ''
    Write-Host "注意：端口 $Port 被其他程序占用，已改用端口 $chosen。收藏库数据按「地址 + 端口」隔离，" -ForegroundColor Yellow
    Write-Host '      在旧端口下的收藏不会显示在新端口下；如需使用旧收藏，可关闭占用程序后用原端口重新启动，或导入备份恢复。' -ForegroundColor Yellow
}
Write-Host ''
Open-Browser $url

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        try {
            $request = $context.Request
            $response = $context.Response
            $method = $request.HttpMethod.ToUpperInvariant()
            if ($method -ne 'GET' -and $method -ne 'HEAD') {
                $response.AddHeader('Allow', 'GET, HEAD')
                Send-TextResponse $response 405 'Method Not Allowed'
                continue
            }
            $target = $request.Url.AbsolutePath
            try {
                $path = [System.Uri]::UnescapeDataString($target)
            } catch {
                Send-TextResponse $response 400 'Bad Request'
                continue
            }
            if ($path.Contains('\') -or $path.Contains('..')) {
                Send-TextResponse $response 403 'Forbidden'
                continue
            }
            if ($path -eq '/' -or $path -eq '') {
                $path = '/index.html'
            }
            $rel = $path.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
            $full = [System.IO.Path]::GetFullPath((Join-Path $rootFull $rel))
            if (-not $full.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
                Send-TextResponse $response 403 'Forbidden'
                continue
            }
            if (Test-Path -LiteralPath $full -PathType Container) {
                $full = Join-Path $full 'index.html'
            }
            if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
                Send-TextResponse $response 404 'Not Found'
                continue
            }
            $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
            if ($mime.ContainsKey($ext)) { $type = $mime[$ext] } else { $type = 'application/octet-stream' }
            $bytes = [System.IO.File]::ReadAllBytes($full)
            $response.StatusCode = 200
            $response.ContentType = $type
            $response.ContentLength64 = $bytes.Length
            $response.AddHeader('Cache-Control', 'no-cache')
            $response.AddHeader('X-Content-Type-Options', 'nosniff')
            if ($method -eq 'GET' -and $bytes.Length -gt 0) {
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            }
            $response.Close()
        } catch {
            # 单个请求异常不退出服务
            try { $context.Response.Abort() } catch { }
        }
    }
} finally {
    try { $listener.Stop() } catch { }
    try { $listener.Close() } catch { }
    Write-Host '本地服务已停止。'
}
