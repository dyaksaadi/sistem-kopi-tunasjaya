# Verifikasi HTTP Modul 1 (FR-1.1 - FR-1.5) per peran.
# Jalankan setelah `npm run dev`: powershell -File scripts/verify-modul1.ps1
$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3000'

Add-Type -AssemblyName System.Net.Http
$handler = New-Object System.Net.Http.HttpClientHandler
$handler.AllowAutoRedirect = $false
$handler.UseCookies = $false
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

function Do-Login($user, $pass) {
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
  Write-Host "LOGIN $user -> $([int]$resp.StatusCode) loc=$loc"
  return (Get-Cookie $resp)
}

function Get-Page($path, $cookie) {
  $req = New-Object System.Net.Http.HttpRequestMessage('GET', "$base$path")
  if ($cookie) { $req.Headers.TryAddWithoutValidation('Cookie', $cookie) | Out-Null }
  $resp = $client.SendAsync($req).GetAwaiter().GetResult()
  $raw = Read-Text $resp
  $text = [regex]::Replace($raw, '<[^>]+>', ' ')
  $text = [regex]::Replace($text, '\s+', ' ')
  $loc = $null
  if ($resp.Headers.Location) { $loc = $resp.Headers.Location.ToString() }
  return @([int]$resp.StatusCode, $loc, $text, $raw)
}

$failures = @()
function Check($label, $condition, $detail) {
  if ($condition) { Write-Host "  OK   $label $detail" }
  else { Write-Host "  FAIL $label $detail"; $script:failures += $label }
}

$modulePages = @(
  '/pembelian', '/proses', '/penjualan', '/stok-green-bean', '/stok-kopi-ndeso',
  '/riwayat-stok', '/musim-panen', '/import-export'
)

$cOwner = Do-Login 'owner' 'owner123'
$cAdmin = Do-Login 'admin' 'admin123'

Write-Host "`n== Tanpa login =="
$p = Get-Page '/pembelian' $null
Check 'tanpa login -> /pembelian redirect ke /login' ($p[0] -eq 307 -and $p[1] -match '/login') "code=$($p[0]) loc=$($p[1])"

Write-Host "`n== Owner =="
foreach ($path in $modulePages) {
  $r = Get-Page $path $cOwner
  Check "OWNER $path 200" ($r[0] -eq 200 -and $r[2] -notmatch 'Akses ditolak') "code=$($r[0])"
}
$r = Get-Page '/pembelian' $cOwner
Check 'OWNER melihat banner DATA DUMMY' ($r[2] -match 'DATA DUMMY') ''
Check 'OWNER melihat menu Pengaturan' ($r[3] -match 'href="/pengaturan"') ''
Check 'OWNER melihat menu Dashboard' ($r[3] -match 'href="/dashboard"') ''
Check 'OWNER melihat menu Stok Green Bean' ($r[3] -match 'href="/stok-green-bean"') ''
$r = Get-Page '/pengaturan' $cOwner
Check 'OWNER /pengaturan 200 tanpa penolakan' ($r[0] -eq 200 -and $r[2] -notmatch 'Akses ditolak') "code=$($r[0])"
Check 'OWNER /pengaturan memuat daftar batas minimum' ($r[2] -match 'Batas minimum stok') ''
$r = Get-Page '/dashboard' $cOwner
Check 'OWNER /dashboard 200 (placeholder Modul 3)' ($r[0] -eq 200 -and $r[2] -match 'Modul 3') "code=$($r[0])"

Write-Host "`n== Admin =="
foreach ($path in $modulePages) {
  $r = Get-Page $path $cAdmin
  Check "ADMIN $path 200" ($r[0] -eq 200 -and $r[2] -notmatch 'Akses ditolak') "code=$($r[0])"
}
$r = Get-Page '/pembelian' $cAdmin
Check 'ADMIN tidak melihat menu Pengaturan' (-not ($r[3] -match 'href="/pengaturan"')) ''
Check 'ADMIN tidak melihat menu Dashboard' (-not ($r[3] -match 'href="/dashboard"')) ''
Check 'ADMIN tetap melihat menu Pembelian' ($r[3] -match 'href="/pembelian"') ''
Check 'menu aktif memakai penanda kiri 2px, tanpa kotak outline' ($r[3] -match 'aria-\[current=page\]:border-accent' -and $r[3] -notmatch 'outline outline-') ''
$r = Get-Page '/pengaturan' $cAdmin
Check 'ADMIN /pengaturan ditolak di server' ($r[2] -match 'Akses ditolak' -and $r[2] -match 'khusus Owner') "code=$($r[0])"
Check 'ADMIN /pengaturan diarahkan ke halaman input' ($r[2] -match 'halaman input data') ''
$r = Get-Page '/dashboard' $cAdmin
Check 'ADMIN /dashboard ditolak di server' ($r[2] -match 'Akses ditolak' -and $r[2] -match 'khusus Owner') "code=$($r[0])"

Write-Host "`n== Data nyata dari database (bukan hardcode) =="
$r = Get-Page '/pembelian' $cOwner
Check 'pembelian menampilkan transaksi seed' ($r[2] -match 'Kelompok Tani Makmur Teras') ''
Check 'pembelian menampilkan harga rupiah' ($r[2] -match 'Rp') ''
$r = Get-Page '/stok-green-bean' $cOwner
Check 'stok green bean menampilkan harga rata-rata tertimbang' ($r[2] -match 'Harga beli rata-rata') ''
$r = Get-Page '/riwayat-stok' $cOwner
Check 'riwayat stok menampilkan mutasi + peringatan' ($r[2] -match 'Mutasi stok' -and $r[2] -match 'Peringatan batas minimum') ''
$r = Get-Page '/musim-panen' $cOwner
Check 'musim panen menampilkan realisasi vs target' ($r[2] -match 'Pencapaian') ''
$r = Get-Page '/stok-kopi-ndeso' $cOwner
Check 'stok kopi ndeso menampilkan stok kemasan' ($r[2] -match 'Stok bahan kemasan') ''
$r = Get-Page '/import-export' $cOwner
Check 'import-export menampilkan format CSV' ($r[2] -match 'date,supplier,stage') ''

Write-Host "`n== Export CSV (FR-1.4) =="
$expReq = New-Object System.Net.Http.HttpRequestMessage('GET', "$base/api/export?type=PEMBELIAN")
$expReq.Headers.TryAddWithoutValidation('Cookie', $cOwner) | Out-Null
$exp = $client.SendAsync($expReq).GetAwaiter().GetResult()
$expText = Read-Text $exp
Check 'export pembelian 200 + header CSV' ([int]$exp.StatusCode -eq 200 -and $expText -match 'date,supplier,stage') "code=$([int]$exp.StatusCode)"
Check 'export pembelian berisi data seed' ($expText -match 'Pak Slamet') ''
$expNo = $client.GetAsync("$base/api/export?type=PEMBELIAN").GetAwaiter().GetResult()
Check 'export tanpa login 401' ([int]$expNo.StatusCode -eq 401) "code=$([int]$expNo.StatusCode)"

Write-Host "`n== Ringkasan =="
if ($failures.Count -eq 0) { Write-Host 'SEMUA PEMERIKSAAN LULUS' }
else { Write-Host "GAGAL ($($failures.Count)):"; $failures | ForEach-Object { Write-Host "  - $_" }; exit 1 }
