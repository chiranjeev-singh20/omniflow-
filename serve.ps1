param(
  [int]$Port = 5173,
  [switch]$NoBrowser
)

$Root = (Resolve-Path (Split-Path -Parent $MyInvocation.MyCommand.Path)).Path
$MimeTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.js'   = 'application/javascript; charset=utf-8'
  '.mjs'  = 'application/javascript; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.ico'  = 'image/x-icon'
}

$Listener = $null
foreach ($CandidatePort in @($Port, 5174, 8090, 8091, 4173, 0)) {
  try {
    $TestListener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $CandidatePort)
    $TestListener.Start()
    $Listener = $TestListener
    break
  } catch {
    if ($TestListener) { try { $TestListener.Stop() } catch {} }
  }
}

if (-not $Listener) {
  throw "Could not bind any local loopback port."
}

$ActualPort = $Listener.LocalEndpoint.Port
$Url = "http://127.0.0.1:$ActualPort/"
Write-Host "OMNI FLOW running at $Url (No npm/Node required). Press Ctrl+C to stop."
if (-not $NoBrowser) { Start-Process $Url }

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    try {
      $Stream = $Client.GetStream()
      $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $RequestLine = $Reader.ReadLine()
      while ($true) {
        $HeaderLine = $Reader.ReadLine()
        if ([string]::IsNullOrEmpty($HeaderLine)) { break }
      }

      if ($RequestLine -match '^(GET|HEAD)\s+([^\s?]+)') {
        $Method = $Matches[1]
        $ReqPath = [System.Uri]::UnescapeDataString($Matches[2]).TrimStart('/')
        if ([string]::IsNullOrWhiteSpace($ReqPath)) { $ReqPath = 'index.html' }

        $Candidate = Join-Path $Root ($ReqPath -replace '/', '\')
        if ((Test-Path $Candidate -PathType Leaf) -and ((Resolve-Path $Candidate).Path.StartsWith($Root))) {
          $FullPath = (Resolve-Path $Candidate).Path
          $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
          $Mime = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { 'application/octet-stream' }
          $Body = [System.IO.File]::ReadAllBytes($FullPath)
          $Header = "HTTP/1.1 200 OK`r`nContent-Type: $Mime`r`nContent-Length: $($Body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
          $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
          $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
          if ($Method -eq 'GET') {
            $Stream.Write($Body, 0, $Body.Length)
          }
        } else {
          $NotFound = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 404 Not Found`r`nContent-Length: 9`r`nConnection: close`r`n`r`nNot Found")
          $Stream.Write($NotFound, 0, $NotFound.Length)
        }
      }
      $Stream.Flush()
    } catch {
      # Ignore transient client disconnects
    } finally {
      $Client.Close()
    }
  }
} finally {
  $Listener.Stop()
}
