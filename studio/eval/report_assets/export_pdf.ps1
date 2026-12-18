$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$docxPath = Join-Path $repoRoot '金融计量学结课报告.docx'
$pdfPath  = Join-Path $repoRoot '金融计量学结课报告.pdf'

$word = $null
$doc  = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    # Open read-write so TOC update persists cleanly into both DOCX and PDF!
    $doc = $word.Documents.Open($docxPath, $false, $false)
    # Update dynamic Tables of Contents first, tighten TOC rhythm so it fits cleanly on 1 single page
    for ($t = 1; $t -le $doc.TablesOfContents.Count; $t++) {
        $toc = $doc.TablesOfContents.Item($t)
        $toc.Update() | Out-Null
        $toc.Range.ParagraphFormat.SpaceBefore = 1.5
        $toc.Range.ParagraphFormat.SpaceAfter = 1.5
        $toc.Range.ParagraphFormat.LineSpacingRule = 4
        $toc.Range.ParagraphFormat.LineSpacing = 15.5
        $toc.Range.Font.Size = 9.5
    }
    $doc.Fields.Update() | Out-Null
    foreach ($sec in $doc.Sections) {
        foreach ($hf in @($sec.Headers, $sec.Footers)) {
            for ($i = 1; $i -le 3; $i++) {
                try { $hf.Item($i).Range.Fields.Update() | Out-Null } catch {}
            }
        }
    }
    # Second TOC page-number update pass after layout pagination settles
    $doc.Repaginate()
    for ($t = 1; $t -le $doc.TablesOfContents.Count; $t++) {
        $toc = $doc.TablesOfContents.Item($t)
        $toc.UpdatePageNumbers() | Out-Null
        $toc.Range.ParagraphFormat.SpaceBefore = 1.5
        $toc.Range.ParagraphFormat.SpaceAfter = 1.5
        $toc.Range.ParagraphFormat.LineSpacingRule = 4
        $toc.Range.ParagraphFormat.LineSpacing = 15.5
        $toc.Range.Font.Size = 9.5
    }
    $doc.Save()
    $doc.ExportAsFixedFormat($pdfPath, 17, $false, 0, 0, 1, 1, 0, $true, $true, 1)
    $pages = $doc.ComputeStatistics(2)
    Write-Output "DOCX saved with live TOC & PDF exported cleanly: $pdfPath (Word pages=$pages, TOCs=$($doc.TablesOfContents.Count))"
} finally {
    if ($null -ne $doc) {
        try { $doc.Close($false) } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($doc) | Out-Null
    }
    if ($null -ne $word) {
        try { $word.Quit($false) } catch {}
        [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
    }
    [GC]::Collect()
    [GC]::WaitForPendingFinalizers()
}
