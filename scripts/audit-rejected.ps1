# Audit skenario ditolak Modul 1 (stok minus, kg keluar > kg masuk, tanggal masa depan).
$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3000'

Add-Type -AssemblyName System.Net.Http
$h = New-Object System.Net.Http.HttpClientHandler
$h.AllowAutoRedirect = $false; $h.UseCookies = $false
$c = New-Object System.Net.Http.HttpClient($h)
function RT($r){ $r.Content.ReadAsStringAsync().GetAwaiter().GetResult() }
function LOC($r){ if ($r.Headers.Location) { $r.Headers.Location.ToString() } else { $null } }

# login admin
$html = RT ($c.GetAsync("$base/login").GetAwaiter().GetResult())
function GF($n){ $e=[regex]::Escape($n); $m=[regex]::Match($html,"name=""$e""\s+value=""([^""]*)"""); if($m.Success){[System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)} }
$a10=GF '$ACTION_1:0'; $a11=GF '$ACTION_1:1'; $k=GF '$ACTION_KEY'
$f = New-Object System.Net.Http.MultipartFormDataContent
$f.Add((New-Object System.Net.Http.StringContent('')),'$ACTION_REF_1')
$f.Add((New-Object System.Net.Http.StringContent($a10)),'$ACTION_1:0')
$f.Add((New-Object System.Net.Http.StringContent($a11)),'$ACTION_1:1')
$f.Add((New-Object System.Net.Http.StringContent($k)),'$ACTION_KEY')
$f.Add((New-Object System.Net.Http.StringContent('admin')),'username')
$f.Add((New-Object System.Net.Http.StringContent('admin123')),'password')
$req = New-Object System.Net.Http.HttpRequestMessage('POST',"$base/login"); $req.Headers.TryAddWithoutValidation('Origin',$base)|Out-Null; $req.Content=$f
$login = $c.SendAsync($req).GetAwaiter().GetResult()
$cookie = $null; $vals=$null
if($login.Headers.TryGetValues('Set-Cookie',[ref]$vals)){ $cookie = ($vals | Select-Object -First 1) -split ';' | Select-Object -First 1 }

function Get-PageRaw($path) {
  $r = New-Object System.Net.Http.HttpRequestMessage('GET',"$base$path")
  $r.Headers.TryAddWithoutValidation('Cookie',$cookie)|Out-Null
  $resp = $c.SendAsync($r).GetAwaiter().GetResult()
  return RT $resp
}

# ambil action id & supplier dari /pembelian (anchor pada 'Transaksi baru')
$pb = Get-PageRaw '/pembelian'
$anchorPb = $pb.IndexOf('Transaksi baru')
$actionPembelian = ([regex]::Match($pb.Substring($anchorPb), '\$ACTION_ID_[0-9a-f]+')).Value
$supplierId = ([regex]::Match($pb.Substring($pb.IndexOf('name="supplierId"')), 'option value="([0-9a-f-]{36})"')).Groups[1].Value

# ambil action id proses dari /proses (anchor pada 'Transaksi baru')
$pr = Get-PageRaw '/proses'
$anchorPr = $pr.IndexOf('Transaksi baru')
$actionProses = ([regex]::Match($pr.Substring($anchorPr), '\$ACTION_ID_[0-9a-f]+')).Value

function Post($path, $actionId, $fields) {
  $f = New-Object System.Net.Http.MultipartFormDataContent
  $f.Add((New-Object System.Net.Http.StringContent($actionId)), $actionId)
  foreach ($k in $fields.Keys) { $f.Add((New-Object System.Net.Http.StringContent([string]$fields[$k])), $k) }
  $r = New-Object System.Net.Http.HttpRequestMessage('POST',"$base$path")
  $r.Headers.TryAddWithoutValidation('Origin',$base)|Out-Null
  $r.Headers.TryAddWithoutValidation('Cookie',$cookie)|Out-Null
  $r.Content = $f
  $resp = $c.SendAsync($r).GetAwaiter().GetResult()
  return @([int]$resp.StatusCode, (LOC $resp))
}

Write-Output "=== Skenario 1: kg keluar > kg masuk (Proses) ==="
$r = Post '/proses' $actionProses @{
  date = '2026-11-28'
  fromStage = 'WET'
  toStage = 'DRYING'
  inputKg = '10'
  outputKg = '20'
}
Write-Output "  POST -> $($r[0]) loc=$($r[1])"
Write-Output "  Hasil: $(if ($r[1] -match 'error=') { 'DITOLAK (redirect error) -- OK' } else { 'DITERIMA -- BERMASALAH' })"

Write-Output "=== Skenario 2: stok minus (Proses inputKg > saldo) ==="
$r = Post '/proses' $actionProses @{
  date = '2026-11-28'
  fromStage = 'WET'
  toStage = 'DRYING'
  inputKg = '999999'
  outputKg = '100'
}
Write-Output "  POST -> $($r[0]) loc=$($r[1])"
Write-Output "  Hasil: $(if ($r[1] -match 'error=' -and $r[1] -match 'mencukupi') { 'DITOLAK (stok tidak mencukupi) -- OK' } else { 'DITERIMA/ERROR LAIN -- cek' })"

Write-Output "=== Skenario 3: tanggal masa depan (Pembelian) ==="
$r = Post '/pembelian' $actionPembelian @{
  date = '2030-12-31'
  supplierId = $supplierId
  stage = 'WET'
  quantityKg = '5'
  purchasePricePerKg = '17000'
  paymentMethod = 'TUNAI'
}
Write-Output "  POST -> $($r[0]) loc=$($r[1])"
Write-Output "  Hasil: $(if ($r[1] -match 'ok=') { 'DITERIMA (tanggal masa depan diterima, sesuai skema tanpa batas future)' } else { 'DITOLAK -- cek' })"

Write-Output "=== Skenario 4: penjualan melebihi stok green bean ==="
# ambil action penjualan green bean (anchor pada 'Penjualan green bean ke PT')
$pn = Get-PageRaw '/penjualan'
$anchorPn = $pn.IndexOf('Penjualan green bean ke PT')
$actionPenjualan = ([regex]::Match($pn.Substring($anchorPn), '\$ACTION_ID_[0-9a-f]+')).Value
$custId = ([regex]::Match($pn.Substring($pn.IndexOf('name="customerId"')), 'option value="([0-9a-f-]{36})"')).Groups[1].Value
$r = Post '/penjualan' $actionPenjualan @{
  date = '2026-11-28'
  customerId = $custId
  quantityKg = '999999'
  sellingPricePerKg = '50000'
  scaleShrinkageKg = '0'
  notes = ''
}
Write-Output "  POST -> $($r[0]) loc=$($r[1])"
Write-Output "  Hasil: $(if ($r[1] -match 'error=' -and $r[1] -match 'mencukupi') { 'DITOLAK (stok green bean tidak mencukupi) -- OK' } else { 'DITERIMA/ERROR LAIN -- cek' })"