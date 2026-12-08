(function(global){
  'use strict';

  var pdfjsPromise = null;

  function loadPdfJs(){
    if(global.__ALFA_PDFJS_MOCK__) return Promise.resolve(global.__ALFA_PDFJS_MOCK__);
    if(pdfjsPromise) return pdfjsPromise;
    pdfjsPromise = import('/vendor/pdfjs/pdf.min.mjs').then(function(mod){
      var lib = mod && (mod.getDocument ? mod : mod.default);
      if(lib && lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc){
        lib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
      }
      return lib;
    });
    return pdfjsPromise;
  }

  function clusterLineItemsToRows(rawItems){
    var items = (rawItems || []).map(function(it){
      var tr = Array.isArray(it.transform) ? it.transform : [1,0,0,1,0,0];
      var str = String(it.str || '');
      var w = typeof it.width === 'number' ? Math.abs(it.width) : Math.max(4, str.length * 5);
      var h = typeof it.height === 'number' && it.height > 0 ? Math.abs(it.height) : Math.abs(tr[3] || tr[0] || 10);
      return {
        str: str,
        x: Number(tr[4] || 0),
        y: Number(tr[5] || 0),
        w: w,
        h: h
      };
    }).filter(function(it){ return it.str.replace(/\s+/g,'') !== ''; });

    if(!items.length){
      return { lines: [], rows: [], tableRows: [], text: '', hasTable: false };
    }

    items.sort(function(a,b){
      if(Math.abs(b.y - a.y) > 3.5) return b.y - a.y;
      return a.x - b.x;
    });

    var groupedLines = [];
    items.forEach(function(it){
      var last = groupedLines[groupedLines.length - 1];
      if(last && Math.abs(last.y - it.y) <= 3.5){
        last.items.push(it);
      } else {
        groupedLines.push({ y: it.y, items: [it] });
      }
    });

    var segmentedLines = groupedLines.map(function(line){
      line.items.sort(function(a,b){ return a.x - b.x; });
      var segments = [];
      var cur = null;
      line.items.forEach(function(it){
        var txt = it.str.replace(/\s+/g,' ').trim();
        if(!txt) return;
        if(!cur){
          cur = { x: it.x, endX: it.x + it.w, text: txt, h: it.h };
          return;
        }
        var avgCharW = Math.max(3.5, cur.text.length ? (cur.endX - cur.x) / cur.text.length : 5);
        var gap = it.x - cur.endX;
        if(gap > Math.max(8.5, avgCharW * 1.9)){
          segments.push(cur);
          cur = { x: it.x, endX: it.x + it.w, text: txt, h: it.h };
        } else {
          var needsSpace = gap > 1.2 && !/[-/(]$/.test(cur.text) && !/^[,.;:!?)]/.test(txt);
          cur.text += (needsSpace ? ' ' : '') + txt;
          cur.endX = Math.max(cur.endX, it.x + it.w);
          cur.h = Math.max(cur.h, it.h);
        }
      });
      if(cur) segments.push(cur);
      return {
        y: line.y,
        segments: segments,
        maxH: segments.reduce(function(m,s){ return Math.max(m, s.h); }, 0),
        rawText: segments.map(function(s){ return s.text; }).join(' ')
      };
    }).filter(function(l){ return l.segments.length > 0; });

    // Build global X column anchors from multi-segment lines so sparse columns align accurately
    var anchorXs = [];
    segmentedLines.forEach(function(l){
      if(l.segments.length < 2) return;
      l.segments.forEach(function(seg){
        var matched = anchorXs.some(function(ax){ return Math.abs(ax - seg.x) <= 14; });
        if(!matched) anchorXs.push(seg.x);
      });
    });
    anchorXs.sort(function(a,b){ return a - b; });

    var allRows = [];
    var tableRows = [];
    segmentedLines.forEach(function(l){
      if(anchorXs.length >= 2 && l.segments.length >= 2){
        var aligned = new Array(anchorXs.length).fill('');
        l.segments.forEach(function(seg){
          var bestIdx = 0, bestDist = Infinity;
          for(var i = 0; i < anchorXs.length; i++){
            var d = Math.abs(anchorXs[i] - seg.x);
            if(d < bestDist){ bestDist = d; bestIdx = i; }
          }
          aligned[bestIdx] = aligned[bestIdx] ? (aligned[bestIdx] + ' ' + seg.text) : seg.text;
        });
        while(aligned.length && aligned[aligned.length - 1] === '') aligned.pop();
        allRows.push(aligned);
        tableRows.push(aligned);
      } else {
        var row = l.segments.map(function(s){ return s.text; });
        allRows.push(row);
        if(row.length >= 2) tableRows.push(row);
      }
    });

    // Fallback: if no multi-column gap found, check lines with multiple spaces/semicolons/tabs
    if(tableRows.length === 0){
      segmentedLines.forEach(function(l){
        var parts = l.rawText.split(/\s{2,}|\t|;/).map(function(s){ return s.trim(); }).filter(Boolean);
        if(parts.length >= 2) tableRows.push(parts);
      });
    }

    var textLines = segmentedLines.map(function(l){ return l.rawText.trim(); }).filter(Boolean);
    return {
      lines: segmentedLines,
      rows: allRows,
      tableRows: tableRows,
      text: textLines.join('\n'),
      hasTable: tableRows.length >= 2
    };
  }

  async function extractPdf(arrayBuffer, options){
    var opts = options || {};
    var maxPages = opts.maxPages || 60;
    var lib = await loadPdfJs();
    if(!lib || typeof lib.getDocument !== 'function'){
      throw new Error('Leitor de PDF indisponível.');
    }
    var bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);
    var doc;
    try{
      doc = await lib.getDocument({ data: bytes, verbosity: 0 }).promise;
    }catch(workerErr){
      doc = await lib.getDocument({ data: bytes, disableWorker: true, verbosity: 0 }).promise;
    }

    var total = doc.numPages || 0;
    var limit = Math.min(total, maxPages);
    var pages = [];
    for(var p = 1; p <= limit; p++){
      var page = await doc.getPage(p);
      var tc = await page.getTextContent();
      var parsed = clusterLineItemsToRows(tc && tc.items ? tc.items : []);
      pages.push({
        pageNum: p,
        rows: parsed.rows,
        tableRows: parsed.tableRows,
        lines: parsed.lines,
        text: parsed.text,
        hasTable: parsed.hasTable
      });
    }
    return {
      numPages: total,
      parsedPages: limit,
      pages: pages,
      fullText: pages.map(function(pg){ return pg.text; }).filter(Boolean).join('\n\n')
    };
  }

  global.AlfaPdfReader = {
    extractPdf: extractPdf,
    clusterLineItemsToRows: clusterLineItemsToRows
  };
})(typeof window !== 'undefined' ? window : globalThis);
