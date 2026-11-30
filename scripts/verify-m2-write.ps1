$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3000'
Add-Type -AssemblyName System.Net.Http
$h = New-Object System.Net.Http.HttpClientHandler
$h.AllowAutoRedirect = $false; $h.UseCookies = $false
$c = New-Object System.Net.Http.HttpClient($h)
function RT($r){ $r.Content.ReadAsStringAsync().GetAwaiter().GetResult() }
function LOC($r){ if ($r.Headers.Location) { $r.Headers.Location.ToString() } else { $null } }
function GF($html,$n){ $e=[regex]::Escape($n); $m=[regex]::Match($html,"name=""$e""\s+value=""([^""]*)"""); if($m.Success){[System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)} }

$html = RT ($c.GetAsync("$base/login").GetAwaiter().GetResult())
$a10=GF $html '$ACTION_1:0'; $a11=GF $html '$ACTION_1:1'; $k=GF $html '$ACTION_KEY'
$f = New-Object System.Net.Http.MultipartFormDataContent
$f.Add((New-Object System.Net.Http.StringContent('')),'$ACTION_REF_1')
$f.Add((New-Object System.Net.Http.StringContent($a10)),'$ACTION_1:0')
$f.Add((New-Object System.Net.Http.StringContent($a11)),'$ACTION_1:1')
$f.Add((New-Object System.Net.Http.StringContent($k)),'$ACTION_KEY')
$f.Add((New-Object System.Net.Http.StringContent('admin')),'username')
$f.Add((New-Object System.Net.Http.StringContent('admin123')),'password')
$req = New-Object System.Net.Http.HttpRequestMessage('POST',"$base/login"); $req.Headers.TryAddWithoutValidation('Origin',$base)|Out-Null; $req.Content=$f
$login = $c.SendAsync($req).GetAwaiter().GetResult()
$cookie = ($login.Headers.GetValues('Set-Cookie') | Select-Object -First 1) -split ';' | Select-Object -First 1

# action id from harga-ramalan page
$pg = RT ($c.SendAsync((New-Object System.Net.Http.HttpRequestMessage('GET',"$base/harga-ramalan"))).GetAwaiter().GetResult())
# need cookie
$req2 = New-Object System.Net.Http.HttpRequestMessage('GET',"$base/harga-ramalan"); $req2.Headers.TryAddWithoutValidation('Cookie',$cookie)|Out-Null
$pg = RT ($c.SendAsync($req2).GetAwaiter().GetResult())
$actionId = ([regex]::Match($pg.Substring($pg.IndexOf('Input harga manual')), '\$ACTION_ID_[0-9a-f]+')).Value
Write-Output "actionId=$actionId"

function Post($path,$actionId,$fields){
  $f = New-Object System.Net.Http.MultipartFormDataContent
  $f.Add((New-Object System.Net.Http.StringContent($actionId)),$actionId)
  foreach ($kk in $fields.Keys){ $f.Add((New-Object System.Net.Http.StringContent([string]$fields[$kk])),$kk) }
  $r = New-Object System.Net.Http.HttpRequestMessage('POST',"$base$path"); $r.Headers.TryAddWithoutValidation('Origin',$base)|Out-Null; $r.Headers.TryAddWithoutValidation('Cookie',$cookie)|Out-Null; $r.Content=$f
  $resp = $c.SendAsync($r).GetAwaiter().GetResult()
  return @([int]$resp.StatusCode,(LOC $resp))
}

Write-Output "`n== Upsert harga USD/ton tanpa kurs (harus tolak) =="
$r = Post '/harga-ramalan' $actionId @{ date='2026-11-28'; priceOriginal='2'; unitOriginal='USD_TON' }
Write-Output "  -> $($r[0]) loc=$($r[1])"
Write-Output "  $(if ($r[1] -match 'Kurs belum diatur') { 'OK: ditolak karena kurs belum diatur' } else { 'CEK' })"

Write-Output "`n== Upsert harga masa depan (harus tolak) =="
$r = Post '/harga-ramalan' $actionId @{ date='2030-12-31'; priceOriginal='50000'; unitOriginal='RP_KG' }
Write-Output "  -> $($r[0]) loc=$($r[1])"
Write-Output "  $(if ($r[1] -match 'masa depan') { 'OK: ditolak (tanggal masa depan)' } else { 'CEK' })"

Write-Output "`n== Upsert harga 0 (harus tolak) =="
$r = Post '/harga-ramalan' $actionId @{ date='2026-11-28'; priceOriginal='0'; unitOriginal='RP_KG' }
Write-Output "  -> $($r[0]) loc=$($r[1])"
Write-Output "  $(if ($r[1] -match 'lebih dari 0') { 'OK: ditolak (harga <= 0)' } else { 'CEK' })"

Write-Output "`n== Upsert harga valid (RP/kg) =="
$r = Post '/harga-ramalan' $actionId @{ date='2026-11-28'; priceOriginal='49500'; unitOriginal='RP_KG' }
Write-Output "  -> $($r[0]) loc=$($r[1])"
Write-Output "  $(if ($r[1] -match 'ok=') { 'OK: tersimpan' } else { 'CEK' })"

Write-Output "`n== Upsert ulang tanggal sama (upsert, tidak dobel) =="
$r = Post '/harga-ramalan' $actionId @{ date='2026-11-28'; priceOriginal='50000'; unitOriginal='RP_KG' }
Write-Output "  -> $($r[0]) loc=$($r[1])"
Write-Output "  $(if ($r[1] -match 'ok=') { 'OK: upsert (timpa)' } else { 'CEK' })"