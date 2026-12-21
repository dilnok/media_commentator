@echo off
setlocal
title Media Commentator 2.8.1
pushd "%~dp0" || exit /b 1
set "REVIEW_NO_BROWSER="
if /i "%~1"=="--no-browser" set "REVIEW_NO_BROWSER=1"
rem Serve only the application's HTML, CSS and JS in memory on this PC.
powershell.exe -NoLogo -NoProfile -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$port = 47832; $site = '127.0.0.1:' + $port; $url = 'http://' + $site + '/';" ^
  "$html = Get-Content -Raw -Encoding UTF8 -LiteralPath 'index.html';" ^
  "$css = Get-Content -Raw -Encoding UTF8 -LiteralPath 'css/styles.css';" ^
  "$html = [regex]::Replace($html,'<link [^>]+css/styles\.css[^>]*>',{ '<style>' + $css + '</style>' });" ^
  "$html = [regex]::Replace($html,'<script src=.(js/[a-z_]+\.js).></script>',{ param($m) $js = Get-Content -Raw -Encoding UTF8 -LiteralPath $m.Groups[1].Value; '<script>' + $js + '</script>' });" ^
  "$page = [Text.Encoding]::UTF8.GetBytes($html);" ^
  "$server = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port);" ^
  "$server.ExclusiveAddressUse = $true;" ^
  "try { $server.Start() } catch {" ^
  "  $client = [Net.WebClient]::new(); $client.Proxy = $null;" ^
  "  try { if ($client.DownloadString($url+'ping') -ne 'MediaCommentator-2.8.1') { throw 'Local port 47832 is busy.' } } finally { $client.Dispose() };" ^
  "  if (!$env:REVIEW_NO_BROWSER) { Start-Process $url }; exit 0;" ^
  "};" ^
  "try {" ^
  "  Write-Host ('Media Commentator | ' + $url); Write-Host 'Keep this window open while working. It closes automatically after the last tab is closed.';" ^
  "  if (!$env:REVIEW_NO_BROWSER) { Start-Process $url };" ^
  "  $last = [datetime]::UtcNow;" ^
  "  while (([datetime]::UtcNow-$last).TotalMinutes -lt 4) {" ^
  "    if (!$server.Pending()) { Start-Sleep -Milliseconds 150; continue };" ^
  "    $conn = $server.AcceptTcpClient();" ^
  "    try {" ^
  "      $conn.ReceiveTimeout=1000; $conn.SendTimeout=2000; $io=$conn.GetStream();" ^
  "      $reader=[IO.StreamReader]::new($io,[Text.Encoding]::ASCII);" ^
  "      $request=$reader.ReadLine(); $valid=$false;" ^
  "      for ($i=0; $i -lt 64; $i++) { $line=$reader.ReadLine(); if (!$line) { break }; if ($line -eq ('Host: '+$site)) { $valid=$true } };" ^
  "      $code='404 Not Found'; $type='text/plain'; $data=[byte[]]@();" ^
  "      if ($valid -and $request -match '^GET /(?:index\.html)? HTTP/1\.[01]$') {" ^
  "        $code='200 OK'; $type='text/html'; $data=$page; $last=[datetime]::UtcNow;" ^
  "      } elseif ($valid -and $request -match '^GET /ping HTTP/1\.[01]$') {" ^
  "        $code='200 OK'; $data=[Text.Encoding]::ASCII.GetBytes('MediaCommentator-2.8.1'); $last=[datetime]::UtcNow;" ^
  "      };" ^
  "      $headers=@(('HTTP/1.1 '+$code),('Content-Type: '+$type+'; charset=utf-8'),('Content-Length: '+$data.Length),'X-Content-Type-Options: nosniff','X-Frame-Options: DENY','Cache-Control: no-store','Connection: close','','');" ^
  "      $head=[Text.Encoding]::ASCII.GetBytes(($headers -join [Environment]::NewLine));" ^
  "      $io.Write($head,0,$head.Length); $io.Write($data,0,$data.Length);" ^
  "    } catch [IO.IOException] { } finally { $conn.Dispose() }" ^
  "  }" ^
  "} finally { $server.Stop() }"
if errorlevel 1 if not defined REVIEW_NO_BROWSER pause
popd
endlocal
