// [AUNEA-FE-PROC-GRAPH-DRAW-808] START — Dibujo del grafo del AS-IS y su redimensionado.
// FN-940227
function drawProcessGraph(boardOverride=null){
  if(typeof document==='undefined'||typeof document.querySelector!=='function')return;
  // requestAnimationFrame supplies a numeric timestamp: treat only an actual DOM board as an override.
  const board=boardOverride?.nodeType===1?boardOverride:document.querySelector('.process-graph-board');if(!board)return;
  const svg=board.querySelector('.process-graph-lines');if(!svg)return;
  const ns='http://www.w3.org/2000/svg',rect=board.getBoundingClientRect(),els=new Map();
  board.querySelectorAll('[data-graph-node]').forEach(el=>els.set(el.dataset.graphNode,el));
  const nodeRect=id=>{
    const cell=els.get(id);if(!cell)return null;
    const node=cell.querySelector?.('.graph-decision-gateway,.graph-flow-step,.flow-boundary,.graph-route-pending');
    return (node||cell).getBoundingClientRect();
  };
  const edges=JSON.parse(board.dataset.graphEdges||'[]'),branches=JSON.parse(board.dataset.graphBranches||'[]');
  svg.setAttribute('viewBox','0 0 '+board.scrollWidth+' '+board.scrollHeight);
  svg.innerHTML='<defs><marker id="auneaGraphArrowMain" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#4f7563"/></marker><marker id="auneaGraphArrowAlt" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#b9783c"/></marker></defs>';

  const edgeKey=(from,to)=>String(from)+'>'+String(to);
  const branchOriginEdges=new Set(),mergeIncoming=new Set();
  branches.forEach(b=>{
    if(b.yesStart)branchOriginEdges.add(edgeKey(b.decisionId,b.yesStart));
    if(b.noStart)branchOriginEdges.add(edgeKey(b.decisionId,b.noStart));
    if(b.merge&&b.yesPred)mergeIncoming.add(edgeKey(b.yesPred,b.merge));
    if(b.merge&&b.noPred)mergeIncoming.add(edgeKey(b.noPred,b.merge));
  });

  const appendPath=(d,alternative=false,arrow=true)=>{
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',d);
    path.setAttribute('class','graph-path '+(alternative?'graph-path-alternative':'graph-path-main'));
    if(arrow)path.setAttribute('marker-end',alternative?'url(#auneaGraphArrowAlt)':'url(#auneaGraphArrowMain)');
    svg.appendChild(path);
    return path;
  };
  const appendLabel=(label,x,y,alternative=false)=>{
    const textEl=document.createElementNS(ns,'text');
    textEl.setAttribute('x',String(x));textEl.setAttribute('y',String(y));
    textEl.setAttribute('class','graph-path-label '+(alternative?'graph-path-label-alt':'graph-path-label-main'));
    textEl.textContent=label;svg.appendChild(textEl);
  };
  const orthogonal=(ar,br,alternative=false)=>{
    const x1=ar.right-rect.left,y1=ar.top+ar.height/2-rect.top;
    const x2=br.left-rect.left,y2=br.top+br.height/2-rect.top;
    if(Math.abs(y2-y1)<3)return 'M'+x1+' '+y1+'H'+(x2-5);
    const xm=x1+Math.max(22,(x2-x1)/2);
    return 'M'+x1+' '+y1+'H'+xm+'V'+y2+'H'+(x2-5);
  };

  // Draw every normal connector except the two exits of a decision and the two
  // segments that converge into its independent merge point.
  edges.forEach(edge=>{
    const key=edgeKey(edge.from,edge.to);
    if(branchOriginEdges.has(key)||mergeIncoming.has(key))return;
    const ar=nodeRect(edge.from),br=nodeRect(edge.to);if(!ar||!br)return;
    appendPath(orthogonal(ar,br,edge.route==='NO'),edge.route==='NO',true);
  });

  branches.forEach(b=>{
    const dr=nodeRect(b.decisionId);if(!dr||!b.merge)return;
    const tr=nodeRect(b.merge);if(!tr)return;

    const rightX=dr.right-rect.left;
    const centerY=dr.top+dr.height/2-rect.top;
    // Give each decision route its own physical exit from the gateway.
    // SÍ leaves through the right/centre anchor. NO leaves through the bottom centre,
    // descends first and only then turns horizontally into the alternative lane.
    // The two routes therefore never share or cross the same segment at the gateway.
    const noStartX=dr.left+dr.width/2-rect.left;
    const noStartY=dr.bottom-rect.top;
    // The NO line is projected beneath the decision's complete label/metadata,
    // on the original straight vertical → horizontal → merge path.
    // Only its visible START is shifted; this is a drawing choice, not a route edit.
    const decisionCaption=els.get(b.decisionId)?.querySelector('.graph-decision-copy');
    const captionBottom=decisionCaption?.getBoundingClientRect().bottom;
    const noLineStartY=Math.max(noStartY+10,(captionBottom??dr.bottom)-rect.top+10);
    const mainY=tr.top+tr.height/2-rect.top;
    const mergeX=tr.left-rect.left-32;
    const yesRect=b.yesStart&&b.yesStart!==b.merge?nodeRect(b.yesStart):null;
    const yesBottom=yesRect?yesRect.bottom-rect.top:mainY;
    const lowerY=Math.max(mainY+94,noStartY+64,yesBottom+34,noLineStartY+40);

    // SÍ: leaves the gateway to the right, rises to the affirmative card,
    // then returns vertically to the convergence point.
    if(b.yesStart&&b.yesStart!==b.merge){
      const yr=nodeRect(b.yesStart);
      if(yr){
        const targetX=yr.left-rect.left,targetY=yr.top+yr.height/2-rect.top;
        if(Math.abs(targetY-centerY)<4)appendPath('M'+rightX+' '+centerY+'H'+(targetX-5),false,true);
        else appendPath('M'+rightX+' '+centerY+'H'+(rightX+20)+'V'+targetY+'H'+(targetX-5),false,true);
        appendLabel('SÍ',rightX+28,centerY-12,false);
      }
    }else{
      appendPath('M'+rightX+' '+centerY+'H'+mergeX,false,false);
      appendLabel('SÍ',rightX+34,centerY-12,false);
    }

    if(b.yesPred&&b.yesPred!==b.decisionId){
      const yr=nodeRect(b.yesPred);
      if(yr){
        const x1=yr.right-rect.left,y1=yr.top+yr.height/2-rect.top;
        appendPath('M'+x1+' '+y1+'H'+mergeX+'V'+mainY,false,false);
      }
    }

    // NO: old centred vertical-down, lower horizontal, merge-up shape.
    // The first painted pixel starts just below the entire decision copy.
    if(b.noStart&&b.noStart!==b.merge){
      const nr=nodeRect(b.noStart);
      if(nr){
        const targetX=nr.left-rect.left,targetY=nr.top+nr.height/2-rect.top;
        appendPath('M'+noStartX+' '+noLineStartY+'V'+lowerY+'H'+(targetX-18)+'V'+targetY+'H'+(targetX-5),true,true);
        appendLabel('NO',rightX+80,lowerY-12,true);
      }
    }else{
      appendPath('M'+noStartX+' '+noLineStartY+'V'+lowerY+'H'+mergeX+'V'+mainY,true,false);
      appendLabel('NO',rightX+80,lowerY-12,true);
    }

    if(b.noPred&&b.noPred!==b.decisionId){
      const nr=nodeRect(b.noPred);
      if(nr){
        const x1=nr.right-rect.left,y1=nr.top+nr.height/2-rect.top;
        appendPath('M'+x1+' '+y1+'H'+(x1+18)+'V'+lowerY+'H'+mergeX+'V'+mainY,true,false);
      }
    }

    const dot=document.createElementNS(ns,'circle');
    dot.setAttribute('cx',String(mergeX));
    dot.setAttribute('cy',String(mainY));
    dot.setAttribute('r','10');
    dot.setAttribute('class','graph-merge-dot');
    svg.appendChild(dot);
    appendPath('M'+(mergeX+11)+' '+mainY+'H'+(tr.left-rect.left-5),false,true);
  });
}
if(typeof window!=='undefined'&&!window.__auneaProcessGraphResize){
  window.__auneaProcessGraphResize=true;window.addEventListener('resize',()=>{
    const pair=document.querySelectorAll('.pg12-map .process-graph-board');
    if(pair.length)pair.forEach(board=>drawProcessGraph(board));
    else drawProcessGraph();
  });
}

// [AUNEA-FE-PROC-GRAPH-DRAW-808] END
