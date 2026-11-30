$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3000'

Add-Type -AssemblyName System.Net.Http
$handler = New-Object System.Net.Http.HttpClientHandler
$handler.AllowAutoRedirect = $false
$handler.UseCookies = $false   # cookie dikirim manual, agar tes "tanpa login" benar-benar tanpa cookie
$client = New-Object System.Net.Http.HttpClient($handler)

function Read-Text($resp) {
  return $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
}

function Get-Cookie($resp) {
  $vals = $null
  if ($resp.Headers.TryGetValues('Set-Cookie', [ref]$vals)) { return ($vals | Select-Object -First 1) -split ';' | Select-Object -First 1 }
  return $null
}

$html = Read-Text ($client.GetAsync("$base/login").GetAwaiter().GetResult())

function Get-Field($name) {
  $n = [regex]::Escape($name)
  $m = [regex]::Match($html, "name=""$n""\s+value=""([^""]*)""")
  if (-not $m.Success) { return $null }
  return [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)
}

$a10 = Get-Field '$ACTION_1:0'
$a11 = Get-Field '$ACTION_1:1'
$key = Get-Field '$ACTION_KEY'
Write-Output "action id: $(if ($a10) { ($a10 | ConvertFrom-Json).id } else { 'MISSING' })"

function Do-Login($user, $pass) {
  $pairs = @(
    '$ACTION_REF_1=',
    '$ACTION_1:0=' + [uri]::EscapeDataString($a10),
    '$ACTION_1:1=' + [uri]::EscapeDataString($a11),
    '$ACTION_KEY=' + [uri]::EscapeDataString($key),
    'username=' + [uri]::EscapeDataString($user),
    'password=' + [uri]::EscapeDataString($pass)
  )
  $body = [string]::Join('&', $pairs)
  $form = New-Object System.Net.Http.MultipartFormDataContent
  $form.Add((New-Object System.Net.Http.StringContent('')), '$ACTION_REF_1')
  $form.Add((New-Object System.Net.Http.StringContent($a10)), '$ACTION_1:0')
  $form.Add((New-Object System.Net.Http.StringContent($a11)), '$ACTION_1:1')
  $form.Add((New-Object System.Net.Http.StringContent($key)), '$ACTION_KEY')
  $form.Add((New-Object System.Net.Http.StringContent($user)), 'username')
  $form.Add((New-Object System.Net.Http.StringContent($pass)), 'password')
  $req = New-Object System.Net.Http.HttpRequestMessage('POST', "$base/login")
  $req.Headers.TryAddWithoutValidation('Origin', $base) | Out-Null
  $req.Content = $form
  $resp = $client.SendAsync($req).GetAwaiter().GetResult()
  $loc = $null
  if ($resp.Headers.Location) { $loc = $resp.Headers.Location.ToString() }
  $cookie = Get-Cookie $resp
  $code = [int]$resp.StatusCode
  $snippet = ''
  if ($code -eq 200) {
    $t = [regex]::Replace((Read-Text $resp), '<[^>]+>', ' ')
    $t = [regex]::Replace($t, '\s+', ' ')
    $i = $t.IndexOf('Username atau password')
    if ($i -ge 0) { $snippet = 'ERROR_SALAH' } else { $snippet = 'NO_ERROR_TEXT' }
  }
  Write-Host "POST $user -> $code loc=$loc cookie=$(if ($cookie) { ($cookie -split '=')[0] } else { 'NONE' }) $snippet"
  return $cookie
}

function Get-Page($path, $cookie) {
  $req = New-Object System.Net.Http.HttpRequestMessage('GET', "$base$path")
  if ($cookie) { $req.Headers.TryAddWithoutValidation('Cookie', $cookie) | Out-Null }
  $resp = $client.SendAsync($req).GetAwaiter().GetResult()
  $text = [regex]::Replace((Read-Text $resp), '<[^>]+>', ' ')
  $text = [regex]::Replace($text, '\s+', ' ')
  $loc = $null
  if ($resp.Headers.Location) { $loc = $resp.Headers.Location.ToString() }
  return @([int]$resp.StatusCode, $loc, $text)
}

$cOwner = Do-Login 'owner' 'owner123'
$cBad = Do-Login 'owner' 'salah'
$cAdmin = Do-Login 'admin' 'admin123'

$p0 = Get-Page '/dashboard' $null
Write-Output "TANPA LOGIN /dashboard -> $($p0[0]) loc=$($p0[1])"

if ($cOwner) {
  $p = Get-Page '/dashboard' $cOwner
  Write-Output "OWNER /dashboard -> $($p[0]) placeholderModul3=$(($p[2]) -match 'Modul 3')"
  $q = Get-Page '/pengaturan' $cOwner
  Write-Output "OWNER /pengaturan -> $($q[0]) ditolak=$(($q[2]) -match 'Akses ditolak')"
}
if ($cAdmin) {
  $p = Get-Page '/dashboard' $cAdmin
  Write-Output "ADMIN /dashboard -> $($p[0])"
  $q = Get-Page '/pengaturan' $cAdmin
  Write-Output "ADMIN /pengaturan -> $($q[0]) ditolak=$(($q[2]) -match 'Akses ditolak') pesanKhususOwner=$(($q[2]) -match 'khusus Owner')"
}

