# Uji jalur TULIS server action Modul 1 (FR-1.1): simpan pembelian valid + tolak input tidak valid.
# Jalankan setelah `npm run dev`. Setelah uji, jalankan `npm run seed` untuk mengembalikan data dummy.
$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3000'

Add-Type -AssemblyName System.Net.Http
$handler = New-Object System.Net.Http.HttpClientHandler
$handler.AllowAutoRedirect = $false
$handler.UseCookies = $false
$client = New-Object System.Net.Http.HttpClient($handler)

function Read-Text($resp) { return $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult() }
function Location($resp) { if ($resp.Headers.Location) { return $resp.Headers.Location.ToString() } return $null }

$html = Read-Text ($client.GetAsync("$base/login").GetAwaiter().GetResult())
function Get-Field($name) {
  $n = [regex]::Escape($name)
  $m = [regex]::Match($html, "name=""$n""\s+value=""([^""]*)""")
  if (-not $m.Success) { return $null }
  return [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)
}
$a10 = Get-Field '$ACTION_1:0'; $a11 = Get-Field '$ACTION_1:1'; $key = Get-Field '$ACTION_KEY'

# --- login sebagai Admin ---
$form = New-Object System.Net.Http.MultipartFormDataContent
$form.Add((New-Object System.Net.Http.StringContent('')), '$ACTION_REF_1')
$form.Add((New-Object System.Net.Http.StringContent($a10)), '$ACTION_1:0')
$form.Add((New-Object System.Net.Http.StringContent($a11)), '$ACTION_1:1')
$form.Add((New-Object System.Net.Http.StringContent($key)), '$ACTION_KEY')
$form.Add((New-Object System.Net.Http.StringContent('admin')), 'username')
$form.Add((New-Object System.Net.Http.StringContent('admin123')), 'password')
$req = New-Object System.Net.Http.HttpRequestMessage('POST', "$base/login")
$req.Headers.TryAddWithoutValidation('Origin', $base) | Out-Null
$req.Content = $form
$login = $client.SendAsync($req).GetAwaiter().GetResult()
$cookie = $null; $vals = $null
if ($login.Headers.TryGetValues('Set-Cookie', [ref]$vals)) { $cookie = ($vals | Select-Object -First 1) -split ';' | Select-Object -First 1 }
Write-Output "LOGIN admin -> $([int]$login.StatusCode) loc=$(Location $login)"
if (-not $cookie) { Write-Output 'GAGAL: cookie login tidak ada'; exit 1 }

function Get-Page($path) {
  $r = New-Object System.Net.Http.HttpRequestMessage('GET', "$base$path")
  $r.Headers.TryAddWithoutValidation('Cookie', $cookie) | Out-Null
  $resp = $client.SendAsync($r).GetAwaiter().GetResult()
  $raw = Read-Text $resp
  $text = [regex]::Replace($raw, '<[^>]+>', ' ')
  $text = [regex]::Replace($text, '\s+', ' ')
  return @([int]$resp.StatusCode, (Location $resp), $text, $raw)
}

$page = Get-Page '/pembelian'
$htmlP = $page[3]

# action id form "Transaksi baru" (bukan form logout)
$anchor = $htmlP.IndexOf('Transaksi baru')
$actionMatch = [regex]::Match($htmlP.Substring($anchor), '\$ACTION_ID_[0-9a-f]+')
$actionId = $actionMatch.Value
# supplier pertama dari select
$selIdx = $htmlP.IndexOf('name="supplierId"')
$optMatch = [regex]::Match($htmlP.Substring($selIdx), 'option value="([0-9a-f-]{36})"')
$supplierId = $optMatch.Groups[1].Value
Write-Output "actionId=$(if ($actionId) { 'OK' } else { 'MISSING' }) supplierId=$(if ($supplierId) { 'OK' } else { 'MISSING' })"

$failures = @()
function Check($label, $condition, $detail) {
  if ($condition) { Write-Output "  OK   $label $detail" }
  else { Write-Output "  FAIL $label $detail"; $script:failures += $label }
}

function Post-Pembelian($fields) {
  $f = New-Object System.Net.Http.MultipartFormDataContent
  $f.Add((New-Object System.Net.Http.StringContent($actionId)), $actionId)
  foreach ($k in $fields.Keys) { $f.Add((New-Object System.Net.Http.StringContent([string]$fields[$k])), $k) }
  $r = New-Object System.Net.Http.HttpRequestMessage('POST', "$base/pembelian")
  $r.Headers.TryAddWithoutValidation('Origin', $base) | Out-Null
  $r.Headers.TryAddWithoutValidation('Cookie', $cookie) | Out-Null
  $r.Content = $f
  $resp = $client.SendAsync($r).GetAwaiter().GetResult()
  return @([int]$resp.StatusCode, (Location $resp))
}

Write-Output "`n== 1. Simpan pembelian VALID =="
$valid = @{
  date = '2026-11-27'
  supplierId = $supplierId
  stage = 'WET'
  quantityKg = '7'
  purchasePricePerKg = '16000'
  paymentMethod = 'TUNAI'
}
$r = Post-Pembelian $valid
Write-Output "POST valid -> $($r[0]) loc=$($r[1])"
Check 'POST pembelian valid redirect 303' ($r[0] -eq 303) "code=$($r[0])"
Check 'redirect membawa pesan sukses' ($r[1] -match 'ok=' -and $r[1] -match 'tersimpan') "loc=$($r[1])"

# Ikuti URL redirect (?ok=...) agar pesan sukses benar-benar dibaca dari halaman tujuan.
$after = Get-Page $r[1]
Check 'halaman menampilkan pesan sukses' ($after[2] -match 'Transaksi pembelian tersimpan') ''
# Hitung baris hanya di dalam <tbody> tabel (bukan payload RSC di <script>).
$tbody = [regex]::Match($after[3], '<tbody[^>]*>(.*?)</tbody>', [System.Text.RegularExpressions.RegexOptions]::Singleline).Groups[1].Value
$tbodyText = [regex]::Replace($tbody, '<[^>]+>', ' ')
$tbodyText = [regex]::Replace($tbodyText, '\s+', ' ')
Check 'baris baru muncul di tabel (7 kg @ Rp 16.000)' ($tbodyText -match '7 kg' -and $tbodyText -match '16\.000') ''
$rowCount = ([regex]::Matches($tbodyText, '27 Nov 2026')).Count
Check 'tepat satu baris uji pada tanggal 27 Nov 2026' ($rowCount -eq 1) "jumlah=$rowCount"

Write-Output "`n== 2. Tolak input TIDAK VALID (kg = 0) =="
$invalid = @{
  date = '2026-11-27'
  supplierId = $supplierId
  stage = 'WET'
  quantityKg = '0'
  purchasePricePerKg = '16000'
  paymentMethod = 'TUNAI'
}
$r2 = Post-Pembelian $invalid
Write-Output "POST invalid -> $($r2[0]) loc=$($r2[1])"
Check 'POST pembelian tidak valid redirect 303' ($r2[0] -eq 303) "code=$($r2[0])"
Check 'redirect membawa pesan error' ($r2[1] -match 'error=' -and $r2[1] -match 'lebih%20dari%200') "loc=$($r2[1])"

# Ikuti URL redirect (?error=...) agar pesan error dibaca dari halaman tujuan.
$after2 = Get-Page $r2[1]
Check 'halaman menampilkan pesan error' ($after2[2] -match 'kg harus lebih dari 0') ''
$tbody2 = [regex]::Match($after2[3], '<tbody[^>]*>(.*?)</tbody>', [System.Text.RegularExpressions.RegexOptions]::Singleline).Groups[1].Value
$tbodyText2 = [regex]::Replace([regex]::Replace($tbody2, '<[^>]+>', ' '), '\s+', ' ')
$rowCount2 = ([regex]::Matches($tbodyText2, '27 Nov 2026')).Count
Check 'input tidak valid tidak menambah baris uji baru' ($rowCount2 -eq $rowCount) "sebelum=$rowCount sesudah=$rowCount2"

Write-Output "`n== 3. Stok bertambah setelah pembelian =="
$stok = Get-Page '/stok-green-bean'
Check 'saldo stok kopi basah ikut bertambah (7 kg masuk)' ($stok[2] -match '327 kg') "cek angka 327 kg (seed 320 + uji 7)"

Write-Output "`n== Ringkasan =="
if ($failures.Count -eq 0) { Write-Output 'SEMUA PEMERIKSAAN TULIS LULUS' }
else { Write-Output "GAGAL ($($failures.Count)):"; $failures | ForEach-Object { Write-Output "  - $_" }; exit 1 }
