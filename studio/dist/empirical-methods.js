/* Method notes are original Chinese adaptations of selected AERS workflows.
   Attribution, revision and licensing for these notes are recorded in studio/METHODS.md. */
(() => {
  "use strict";
  const root="https://github.com/brycewang-stanford/Auto-Empirical-Research-Skills/blob/13131594972d767e25a9d5bc716be76742206beb/";
  const empirical=root+"skills/00.1-Full-empirical-analysis-skill_Python/SKILL.md";
  const library={
    identification:{name:"识别设计",source:empirical,guide:"先写清要解释哪个单位、何时发生处理、对照来自哪里。面板先用 panel 检查重复键、处理逆转、首期已处理和不同进入期。DID 设计用 robustness(kind:'eventStudy') 检验事前平行趋势（含联合 Wald/F 检验）与动态效应，并配 robustness(kind:'placebo') 安慰剂检验；若分批进入（交错 DID），须说明 TWFE 异质性权重偏误及 Callaway-Sant'Anna / Sun-Abraham 稳健估计器的需要。内生性与工具变量分析调用 robustness(kind:'iv') 一次核对 OLS vs 2SLS、第一阶段 F（对照 Stock-Yogo 10% 临界值 16.38）、简约式系数与 DWH 内生性检验，并严谨讨论排除性约束。"},
    specifications:{name:"同样本规格比较",source:empirical,guide:"比较控制项和固定效应时用 compare 固定共同完整样本，记录每次改变、观测数、聚类/HAC与缩尾口径及变化方向。estimate/compare 支持 x 为单个字段或字段数组、winsorPct、seType(cluster|hc1|hac|classical) 与交互固定效应 extraFE。时间序列与实证资产定价（CAPM / Fama-French 多因子）直接调用 timeseries 一次输出 OLS/HC1/Newey-West HAC 系数与 t 值、年化 Alpha、信息比率 IR、Durbin-Watson、Ljung-Box Q、Engle ARCH-LM、ADF 与 Granger 因果检验。保留精度和不显著结果，不为显著性篡改设定。"},
    literature:{name:"文献筛选与综合",source:root+"skills/36-taoyunudt-literature-review-skill/SKILL.md",guide:"围绕一个可回答的主题设计检索词，用 papers 核对 DOI。按相关性、对象和识别方法区分研究。可用 excerpt 查已附材料；正文不可得时把结论保留为待读。按证据的共识、分歧和缺口组织文稿，并说明检索边界。"},
    replication:{name:"结果复核",source:root+"skills/41-sticerd-eee-sewage-econometrics-check/skills/audit-replication/SKILL.md",guide:"对照实际计算的表、样本、模型设定和正文数字。保留模型输入、参数与输出；estimate 和 compare 会自动生成可重跑的核验文件。只有独立执行过复算才能声称已复现。"}
  };

  function fields(t,names){for(const k of names)if(!t.columns.includes(k))throw Error("未找到字段 "+String(k)+"。可先检查表结构。");}
  function feCols(extraFE=[]){return [...new Set(extraFE.flatMap(s=>String(s||"").split("#").map(x=>x.trim()).filter(Boolean)))];}

  async function panel(t,args,signal){
    const {id,time,treatment}=args;
    if(!id||!time||id===time)throw Error("面板需要两个不同的个体、期间字段。");
    fields(t,[id,time,...(treatment?[treatment]:[])]);
    const [ii,ti,di]=[id,time,treatment].map(k=>t.columns.indexOf(k)),units=new Map(),periods=new Set();
    let emptyKey=0,duplicates=0,missingTreatment=0,invalidTreatment=0,unordered=0,treatedObs=0,validTreatment=0;
    let minOrder=Infinity,maxOrder=-Infinity,minLabel="",maxLabel="";
    for await(const batch of FinStore.blocks(t)){signal.throwIfAborted();for(const row of batch){
      if(FinData.isMissing(row[ii])||FinData.isMissing(row[ti])){emptyKey++;continue;}
      const key=String(row[ii]).trim(),p=String(row[ti]).trim();periods.add(p);
      if(!units.has(key))units.set(key,new Map());
      const obs=units.get(key);
      if(obs.has(p)){duplicates++;continue;}
      let order=FinData.asNum(p);
      if(!Number.isFinite(order)&&/^\d{4}-\d\d-\d\d$/.test(p))order=Date.parse(p);
      if(!Number.isFinite(order))unordered++;
      else {
        if(order<minOrder){minOrder=order;minLabel=p;}
        if(order>maxOrder){maxOrder=order;maxLabel=p;}
      }
      const d=treatment?FinData.asNum(row[di]):null;
      if(treatment){
        if(FinData.isMissing(row[di])) missingTreatment++;
        else if(d!==0 && d!==1) invalidTreatment++;
        else { validTreatment++; if(d===1) treatedObs++; }
      }
      obs.set(p,{p,order,d});
    }}
    let shortPanels=0,minPeriods=Infinity,maxPeriods=0;
    for(const history of units.values()){
      if(history.size!==periods.size)shortPanels++;
      minPeriods=Math.min(minPeriods,history.size);maxPeriods=Math.max(maxPeriods,history.size);
    }
    const result={table:t.name,rows:t.rowCount,entities:units.size,periods:periods.size,
      ...(minLabel?{periodRange:[minLabel,maxLabel]}:{}),
      missingKeys:emptyKey,duplicateKeys:duplicates,
      entitiesMissingPeriods:shortPanels,minPeriodsPerEntity:units.size?minPeriods:0,maxPeriodsPerEntity:maxPeriods,balanced:!!units.size&&!shortPanels&&!duplicates&&!emptyKey};
    if(!treatment)return result;
    Object.assign(result,{treatment,validTreatment,treatedObservations:treatedObs,treatmentRate:validTreatment?Number((treatedObs/validTreatment).toFixed(4)):0,missingTreatment,invalidTreatment,unorderedPeriods:unordered});
    if(duplicates||invalidTreatment||unordered){result.timing="键重复、期间不可排序或处理编码非二元，暂不能判读处理时点。";return result;}
    let atEntry=0,never=0,reversals=0,incomplete=0;const cohorts=new Map();
    for(const obs of units.values()){
      const a=[...obs.values()].sort((x,y)=>x.order-y.order);
      if(a.some(r=>!Number.isFinite(r.d))){incomplete++;continue;}
      if(a[0].d===1)atEntry++;
      if(a.every(r=>r.d===0)){never++;continue;}
      if(a.some((r,i)=>i && r.d<a[i-1].d))reversals++;
      const onset=a.find((r,i)=>i&&r.d===1&&a[i-1].d===0);
      if(onset)cohorts.set(onset.p,(cohorts.get(onset.p)||0)+1);
    }
    return {...result,treatedAtFirstObservation:atEntry,neverObservedTreated:never,reversingEntities:reversals,entitiesWithMissingTreatment:incomplete,
      observedOnsets:Object.fromEntries([...cohorts.entries()].sort((a,b)=>{const na=Number(a[0]),nb=Number(b[0]);return Number.isFinite(na)&&Number.isFinite(nb)?na-nb:String(a[0]).localeCompare(String(b[0]));})),
      interpretation:cohorts.size>1?"观察到多个进入批次（交错 DID）。传统 TWFE 仅作为基准，建议结合事件研究与异质性稳健 DID 核对设计。":"观察到的状态变化不能单独验证因果识别，建议结合平行趋势检验核查识别假设。"};
  }

  function clusterColsOf(cluster){
    if(Array.isArray(cluster))return cluster.map(s=>String(s||"").trim()).filter(Boolean);
    return typeof cluster==="string"&&cluster.trim()?[cluster.trim()]:[];
  }

  function design(a){
    const y=typeof a.y==="string"?a.y.trim():"";
    const xIn=a.x??a.treatment;
    const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
    const rawCtrls=Array.isArray(a.controls)?a.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
    const x=xRaw[0]||"";
    const controls=[...new Set([...xRaw.slice(1),...rawCtrls])];
    if(!x||!y||x===y||controls.length>15||new Set([x,y,...controls]).size!==controls.length+2)throw Error("请提供不同的 Y、X（支持单字段或数组）和最多 15 个不重复的控制项。");
    const winsorPct=a.winsorPct!=null?Number(a.winsorPct):(a.winsor?0.01:0);
    if(!Number.isFinite(winsorPct)||winsorPct<0||winsorPct>0.1)throw Error("winsorPct 须在 0 到 0.1 之间（例如 0.01 表示 1%/99% 缩尾）。");
    const cList=clusterColsOf(a.cluster);
    let seType=String(a.seType||(cList.length>=2?"twoway":cList.length===1?"cluster":"hc1")).trim().toLowerCase();
    if(/^(?:newey[-_]?west|nw|hac)$/i.test(seType))seType="hac";
    if(/^(?:two[-_]?way|cgm|petersen)$/i.test(seType))seType="twoway";
    if(cList.length>=2&&seType==="cluster")seType="twoway";
    if(!["cluster","twoway","hc1","hac","classical"].includes(seType))throw Error("seType 须为 cluster、twoway、hc1、hac 或 classical。");
    if((seType==="cluster"||seType==="twoway")&&!cList.length)throw Error("使用聚类标准误时需指定 cluster 字段（双向聚类传两元素数组 [col1, col2]）。");
    const hacLags=a.hacLags!=null?Number(a.hacLags):(a.maxLags!=null?Number(a.maxLags):null);
    const extraFE=Array.isArray(a.extraFE)?a.extraFE.map(s=>String(s||"").trim()).filter(Boolean):[];
    const weightCol=typeof (a.weights??a.weightCol)==="string"?String(a.weights??a.weightCol).trim():"";
    const dropSingletons=Boolean(a.dropSingletons);
    const rawMdl=String(a.model||"ols").trim().toLowerCase();
    const model=rawMdl==="logistic"?"logit":(rawMdl==="poisson"||rawMdl==="poisson_pml"?"ppml":(rawMdl==="qreg"||rawMdl==="qr"||rawMdl==="lad"?"quantile":(rawMdl==="coxph"||rawMdl==="cox_ph"||rawMdl==="survival"?"cox":(["gmm","sys_gmm","system_gmm","diff_gmm","difference_gmm","dynamic_gmm","ab_gmm","xtabond2"].includes(rawMdl)?"gmm":rawMdl))));
    if(!["ols","logit","probit","ppml","quantile","cox","gmm"].includes(model))throw Error("model 须为 ols、logit、probit、ppml、quantile、cox 或 gmm。");
    return {
      y,x,controls,model,entityFE:!!a.entity,timeFE:!!a.time,idCol:a.entity||"",timeCol:a.time||"",extraFE,
      seType,clusterCol:cList.length>=2?cList:(cList[0]||""),winsorPct,
      ...(weightCol?{weightCol}:{}),
      ...(dropSingletons?{dropSingletons}:{}),
      ...(hacLags!=null&&Number.isInteger(hacLags)&&hacLags>=0?{hacLags}:{})
    };
  }

  function fit(ds,a,compare=false){
    const cfg=design(a),cList=clusterColsOf(cfg.clusterCol);
    const num=[cfg.y,cfg.x,...cfg.controls,...(cfg.weightCol?[cfg.weightCol]:[])];
    const keys=[cfg.idCol,cfg.timeCol,...cList,...feCols(cfg.extraFE)].filter(Boolean);
    fields(ds,[...num,...keys]);
    const coverage=FinAnalytics.modelCoverage(ds,{...cfg,clusterCol:cList[0]||""});
    if(coverage.complete<num.length+2)return {estimable:false,coverage};
    const rows=ds.rows.filter(r=>num.every(k=>Number.isFinite(FinAnalytics.asNumber(r[k])))&&keys.every(k=>!FinAnalytics.isMissing(r[k])));
    const common={...ds,rows};
    const hasFE=cfg.entityFE||cfg.timeFE||cfg.extraFE.length>0;
    const isGlm=cfg.model&&cfg.model!=="ols";
    const mainLabel=isGlm?cfg.model.toUpperCase():"主规格";
    const specifications=[];
    if(compare&&(cfg.controls.length||hasFE))specifications.push(["基准关联",{...cfg,controls:[],entityFE:false,timeFE:false,extraFE:[]}]);
    if(compare&&cfg.controls.length&&hasFE)specifications.push(["加入控制项",{...cfg,entityFE:false,timeFE:false,extraFE:[]}]);
    specifications.push([mainLabel,cfg]);
    const models=specifications.map(([label,settings])=>{
      if(isGlm){
        const r=FinAnalytics.fitGLM(common,{...settings,model:cfg.model});
        return {
          label,model:r.model,n:r.n,coefficient:r.xTerm.coef,se:r.xTerm.se,t:r.xTerm.z,z:r.xTerm.z,p:r.xTerm.p,stars:r.xTerm.stars,
          ci95:[r.xTerm.lo,r.xTerm.hi],ame:r.ame,mem:r.mem,marginalEffects:r.marginalEffects,
          logLik:r.logLik,nullLogLik:r.nullLogLik,pseudoR2:r.pseudoR2,
          ...(r.lrChi2!=null?{lrChi2:r.lrChi2,lrDf:r.lrDf,lrP:r.lrP}:{}),
          ...(r.classification?{classification:r.classification}:{}),
          ...(r.r2!=null?{r2:r.r2}:{}),
          ...(r.rocAuc!=null?{rocAuc:r.rocAuc}:{}),
          aic:r.aic,bic:r.bic,
          ...(r.waldChi2!=null?{waldChi2:r.waldChi2,waldP:r.waldP,waldDf:r.waldDf}:{}),
          converged:r.converged,iterations:r.iterations,
          seType:r.seType,clusters:r.nClusters,
          ...(r.clusterCounts?{clusterCounts:r.clusterCounts}:{}),
          entityFE:r.entityFE,timeFE:r.timeFE,extraFE:r.extraFE,
          entityCol:r.entityCol,timeCol:r.timeCol,clusterCol:r.clusterCol,
          terms:r.terms,settings
        };
      }
      const r=FinAnalytics.regress(common,settings);
      return {
        label,n:r.n,coefficient:r.xTerm.coef,se:r.xTerm.se,t:r.xTerm.t,p:r.xTerm.p,stars:r.xTerm.stars,
        ci95:[r.xTerm.lo,r.xTerm.hi],seType:r.seType,
        ...(r.hacLags?{hacLags:r.hacLags}:{}),
        clusters:r.nClusters,
        ...(r.clusterCounts?{clusterCounts:r.clusterCounts}:{}),
        ...(r.psdAdjusted?{psdAdjusted:r.psdAdjusted}:{}),
        ...(r.singletonsDropped?{singletonsDropped:r.singletonsDropped}:{}),
        ...(r.seFallbackWarning?{seFallbackWarning:r.seFallbackWarning}:{}),
        entityFE:Boolean(settings.entityFE&&settings.idCol),
        timeFE:Boolean(settings.timeFE&&settings.timeCol),
        extraFE:Array.isArray(settings.extraFE)?[...settings.extraFE]:[],
        entityCol:settings.idCol||"",
        timeCol:settings.timeCol||"",
        clusterCol:Array.isArray(settings.clusterCol)?[...settings.clusterCol]:(settings.clusterCol||""),
        winsorPct:r.winsorPct,r2:r.r2,adjustedR2:r.adjustedR2,withinR2:r.withinR2,
        ...(r.betweenR2!=null?{betweenR2:r.betweenR2}:{}),
        ...(r.overallR2!=null?{overallR2:r.overallR2}:{}),
        omitted:r.omitted,terms:r.terms,
        ...(r.bp?{bp:r.bp}:{}),settings
      };
    });
    return {estimable:true,...(isGlm?{model:cfg.model}:{}),total:ds.rows.length,complete:rows.length,dropped:ds.rows.length-rows.length,winsorPct:cfg.winsorPct,extraFE:cfg.extraFE,models};
  }

  async function loadSubset(t,cols,where,signal){
    const useCols=where?[...t.columns]:[...new Set(cols)];
    fields(t,cols);
    const ix=useCols.map(k=>t.columns.indexOf(k));
    const pred=where&&globalThis.FinTransform?FinTransform.compileWhere(where,t.columns):null;
    const rows=[];
    for await(const batch of FinStore.blocks(t)){
      signal.throwIfAborted();
      for(const row of batch){
        if(pred&&!pred(row))continue;
        rows.push(Object.fromEntries(useCols.map((k,i)=>[k,row[ix[i]]])));
      }
    }
    return {columns:useCols,numericColumns:t.numericColumns||[],rows};
  }

  async function estimate(t,args,ctx,compare){
    const rawMdl=String(args.model||"ols").trim().toLowerCase();
    // Dynamic Panel GMM (Arellano-Bond Difference GMM & Blundell-Bond System GMM)
    if(["gmm","sys_gmm","system_gmm","diff_gmm","difference_gmm","dynamic_gmm","ab_gmm","xtabond2"].includes(rawMdl)){
      const y=String(args.y||"").trim();
      if(!y)throw Error("动态面板 GMM 需要因变量 y。");
      const entityCol=String(args.entity||args.entityCol||args.id||args.idCol||"").trim();
      const timeCol=String(args.time||args.timeCol||"").trim();
      if(!entityCol||!timeCol)throw Error("动态面板 GMM 需要指定 entity（个体）与 time（时间）字段。");
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const rhs=[...new Set([...xRaw,...rawCtrls])].filter(c=>c!==y);
      const variant=(rawMdl==="diff_gmm"||rawMdl==="difference_gmm"||String(args.variant||"").trim().toLowerCase().startsWith("diff"))?"difference":"system";
      const cols=[...new Set([y,...rhs,entityCol,timeCol].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.panelDynamicGMM(ds,{
        y,
        x:xRaw.filter(c=>c!==y),
        controls:rawCtrls.filter(c=>c!==y),
        entityCol,
        timeCol,
        variant,
        lags:args.lags!=null?Number(args.lags):1,
        maxInstrumentLag:args.maxInstrumentLag??args.maxLag??null,
        collapse:args.collapse!==false,
        twoStep:args.twoStep!==false,
        timeDummies:Boolean(args.timeDummies),
      });
      const mObj={
        label:r.variant==="difference"?"Diff GMM":"System GMM",
        ...r,
        model:"gmm",
        n:r.nObs,
        coefficient:r.xTerm?.coef,
        se:r.xTerm?.se,
        t:r.xTerm?.z,
        z:r.xTerm?.z,
        p:r.xTerm?.p,
        stars:r.xTerm?.stars,
        ci95:r.xTerm?[r.xTerm.lo,r.xTerm.hi]:null,
        entityFE:true,
        timeFE:Boolean(r.timeDummies),
        extraFE:[],
        entityCol,
        timeCol,
        clusterCol:entityCol,
        settings:{
          y,x:xRaw.filter(c=>c!==y),controls:rawCtrls.filter(c=>c!==y),model:"gmm",
          variant:r.variant,lags:r.lags,maxInstrumentLag:r.maxInstrumentLag,
          collapse:r.collapse,twoStep:r.twoStep,timeDummies:r.timeDummies,
          entityFE:true,timeFE:Boolean(r.timeDummies),idCol:entityCol,timeCol,
        },
      };
      if(!args.where){
        ctx.recipes?.push({
          version:1,operation:"estimate",input:t.name,
          parameters:{table:args.table,model:"gmm",variant:r.variant,y,x:xRaw,controls:rawCtrls,entity:entityCol,time:timeCol,lags:r.lags,collapse:r.collapse,twoStep:r.twoStep,timeDummies:r.timeDummies},
          expected:[{label:mObj.label,n:mObj.n,coefficient:mObj.coefficient,se:mObj.se}],
          complete:r.nObs,
        });
      }
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.nObs,dropped:ds.rows.length-r.nObs,...r,model:"gmm",models:[mObj]};
    }
    // Cox Proportional Hazards Survival Analysis
    if(["cox","coxph","cox_ph","survival"].includes(rawMdl)){
      const durCol=String(args.duration||args.time||args.timeCol||args.y||"").trim();
      const evCol=String(args.event||args.status||args.statusCol||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const rhs=[...new Set([...xRaw,...rawCtrls])];
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const cols=[...new Set([durCol,evCol,...rhs,...cList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.coxPH(ds,{
        duration:durCol,event:evCol,x:xRaw,controls:rawCtrls,
        seType:args.seType||(cList.length?"cluster":"hc1"),clusterCol:cList[0]||"",
      });
      const mObj={
        label:"Cox PH",...r,
        coefficient:r.xTerm.coef,se:r.xTerm.se,t:r.xTerm.z,z:r.xTerm.z,p:r.xTerm.p,stars:r.xTerm.stars,
        ci95:[r.xTerm.lo,r.xTerm.hi],
      };
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r,models:[mObj]};
    }
    // Quantile Regression (single tau or multi-tau array)
    if(["quantile","qreg","qr","lad"].includes(rawMdl)){
      const cfg=design({...args,model:"quantile"});
      const cols=[...new Set([cfg.y,cfg.x,...cfg.controls].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.quantileRegression(ds,{
        y:cfg.y,x:cfg.x,controls:cfg.controls,
        tau:args.tau,taus:args.taus,bootRuns:args.bootRuns,seed:args.seed,
      });
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r};
    }
    // Stage 2 v5.1 Specialist Panel, Limited-Dependent-Variable, Shift-Share & ARIMA Estimators
    if(["re","random_effects","randomeffects","panel_re","xtreg_re"].includes(rawMdl)){
      const y=String(args.y||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const entityCol=String(args.entity||args.entityCol||args.id||args.idCol||"").trim();
      const timeCol=String(args.time||args.timeCol||"").trim();
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const cols=[...new Set([y,...xRaw,...rawCtrls,entityCol,timeCol,...cList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.panelRE(ds,{
        y,x:xRaw,controls:rawCtrls,idCol:entityCol,timeCol,
        seType:args.seType||(cList.length?"cluster":"classical"),clusterCol:cList[0]||"",
      });
      const mObj={
        label:"Random Effects (GLS)",...r,model:"re",
        coefficient:r.xTerm?.coef,se:r.xTerm?.se,t:r.xTerm?.z??r.xTerm?.t,p:r.xTerm?.p,stars:r.xTerm?.stars,
        ci95:r.xTerm?[r.xTerm.lo,r.xTerm.hi]:null,
        settings:{y,x:xRaw,controls:rawCtrls,model:"re",idCol:entityCol,timeCol,clusterCol:cList[0]||"",seType:r.seType},
      };
      if(!args.where)ctx.recipes?.push({version:1,operation:"estimate",input:t.name,parameters:{table:args.table,model:"re",y,x:xRaw,controls:rawCtrls,entity:entityCol,time:timeCol},expected:[{label:mObj.label,n:r.n,coefficient:mObj.coefficient,se:mObj.se}],complete:r.n});
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r,model:"re",models:[mObj]};
    }
    if(["fd","first_diff","first_difference","panel_fd","firstdiff"].includes(rawMdl)){
      const y=String(args.y||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const entityCol=String(args.entity||args.entityCol||args.id||args.idCol||"").trim();
      const timeCol=String(args.time||args.timeCol||"").trim();
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const cols=[...new Set([y,...xRaw,...rawCtrls,entityCol,timeCol,...cList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.panelFD(ds,{
        y,x:xRaw,controls:rawCtrls,idCol:entityCol,timeCol,
        timeFE:Boolean(args.timeFE),includeIntercept:Boolean(args.includeIntercept),
        seType:args.seType||(cList.length?"cluster":"cluster"),clusterCol:cList[0]||"",
      });
      const mObj={
        label:"First Difference (FD)",...r,model:"fd",
        coefficient:r.xTerm?.coef,se:r.xTerm?.se,t:r.xTerm?.t,p:r.xTerm?.p,stars:r.xTerm?.stars,
        ci95:r.xTerm?[r.xTerm.lo,r.xTerm.hi]:null,
        settings:{y,x:xRaw,controls:rawCtrls,model:"fd",idCol:entityCol,timeCol,timeFE:Boolean(args.timeFE),clusterCol:cList[0]||entityCol,seType:r.seType},
      };
      if(!args.where)ctx.recipes?.push({version:1,operation:"estimate",input:t.name,parameters:{table:args.table,model:"fd",y,x:xRaw,controls:rawCtrls,entity:entityCol,time:timeCol},expected:[{label:mObj.label,n:r.n,coefficient:mObj.coefficient,se:mObj.se}],complete:r.n});
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r,model:"fd",models:[mObj]};
    }
    if(["tobit","tobit_reg","censored"].includes(rawMdl)){
      const y=String(args.y||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const cols=[...new Set([y,...xRaw,...rawCtrls,...cList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.tobitReg(ds,{
        y,x:xRaw,controls:rawCtrls,
        lower:args.lower!==undefined?args.lower:(args.ll!==undefined?args.ll:0),
        upper:args.upper!==undefined?args.upper:(args.ul!==undefined?args.ul:null),
        seType:args.seType||(cList.length?"cluster":"classical"),clusterCol:cList[0]||"",
      });
      const mObj={
        label:"Tobit MLE",...r,model:"tobit",
        coefficient:r.xTerm?.coef,se:r.xTerm?.se,t:r.xTerm?.z,z:r.xTerm?.z,p:r.xTerm?.p,stars:r.xTerm?.stars,
        ci95:r.xTerm?[r.xTerm.lo,r.xTerm.hi]:null,
        settings:{y,x:xRaw,controls:rawCtrls,model:"tobit",lower:r.lower,upper:r.upper,seType:r.seType,clusterCol:cList[0]||""},
      };
      if(!args.where)ctx.recipes?.push({version:1,operation:"estimate",input:t.name,parameters:{table:args.table,model:"tobit",y,x:xRaw,controls:rawCtrls,lower:r.lower,upper:r.upper},expected:[{label:mObj.label,n:r.n,coefficient:mObj.coefficient,se:mObj.se}],complete:r.n});
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r,model:"tobit",models:[mObj]};
    }
    if(["truncreg","trunc_reg","truncated"].includes(rawMdl)){
      const y=String(args.y||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const cols=[...new Set([y,...xRaw,...rawCtrls].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.truncReg(ds,{
        y,x:xRaw,controls:rawCtrls,
        lower:args.lower!==undefined?args.lower:(args.ll!==undefined?args.ll:0),
        upper:args.upper!==undefined?args.upper:(args.ul!==undefined?args.ul:null),
      });
      const mObj={
        label:"Truncated Reg MLE",...r,model:"truncreg",
        coefficient:r.xTerm?.coef,se:r.xTerm?.se,t:r.xTerm?.z,z:r.xTerm?.z,p:r.xTerm?.p,stars:r.xTerm?.stars,
        ci95:r.xTerm?[r.xTerm.lo,r.xTerm.hi]:null,
        settings:{y,x:xRaw,controls:rawCtrls,model:"truncreg",lower:r.lower,upper:r.upper},
      };
      if(!args.where)ctx.recipes?.push({version:1,operation:"estimate",input:t.name,parameters:{table:args.table,model:"truncreg",y,x:xRaw,controls:rawCtrls,lower:r.lower,upper:r.upper},expected:[{label:mObj.label,n:r.n,coefficient:mObj.coefficient,se:mObj.se}],complete:r.n});
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r,model:"truncreg",models:[mObj]};
    }
    if(["mlogit","multinomial","multinomial_logit","mnl"].includes(rawMdl)){
      const y=String(args.y||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const cols=[...new Set([y,...xRaw,...rawCtrls].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.multinomialLogit(ds,{
        y,x:xRaw,controls:rawCtrls,
        baseCategory:args.baseCategory??args.baseOutcome??null,
      });
      const mObj={
        label:"Multinomial Logit",...r,model:"mlogit",
        coefficient:r.xTerm?.coef,se:r.xTerm?.se,t:r.xTerm?.z,z:r.xTerm?.z,p:r.xTerm?.p,stars:r.xTerm?.stars,
        ci95:r.xTerm?[r.xTerm.lo,r.xTerm.hi]:null,
        settings:{y,x:xRaw,controls:rawCtrls,model:"mlogit",baseCategory:r.baseCategory},
      };
      if(!args.where)ctx.recipes?.push({version:1,operation:"estimate",input:t.name,parameters:{table:args.table,model:"mlogit",y,x:xRaw,controls:rawCtrls,baseCategory:r.baseCategory},expected:[{label:mObj.label,n:r.n,coefficient:mObj.coefficient,se:mObj.se}],complete:r.n});
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r,model:"mlogit",models:[mObj]};
    }
    if(["bartik","bartik_iv","shift_share","shiftshare","ssaggregate"].includes(rawMdl)){
      const y=String(args.y||"").trim();
      const xCol=Array.isArray(args.x)?String(args.x[0]||"").trim():String(args.x||"").trim();
      const ctrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const shareCols=Array.isArray(args.shareCols)?args.shareCols.map(s=>String(s||"").trim()).filter(Boolean):[];
      const extraCols=[args.weightCol,args.locationCol,args.shockCol,args.shareCol,args.shockValCol].map(s=>String(s||"").trim()).filter(Boolean);
      const cols=[...new Set([y,xCol,...ctrls,...shareCols,...extraCols].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const r=FinAnalytics.bartikIV(ds,{
        y,x:xCol,controls:ctrls,weightCol:args.weightCol||"",
        shareCols,shocks:args.shocks??null,
        locationCol:args.locationCol||"",shockCol:args.shockCol||"",
        shareCol:args.shareCol||"",shockValCol:args.shockValCol||"",
      });
      const mObj={
        label:"Bartik SSIV (BHJ)",...r,model:"bartik",
        coefficient:r.betaShock,se:r.bhjSe,t:r.bhjT,p:r.bhjP,stars:r.bhjStars,
        settings:{y,x:xCol,controls:ctrls,model:"bartik",shareCols,weightCol:args.weightCol||""},
      };
      if(!args.where)ctx.recipes?.push({version:1,operation:"estimate",input:t.name,parameters:{table:args.table,model:"bartik",y,x:xCol,controls:ctrls,shareCols},expected:[{label:mObj.label,n:r.n,coefficient:r.betaShock,se:r.bhjSe}],complete:r.n});
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r,model:"bartik",models:[mObj]};
    }
    if(["arima","arma","ar","ma"].includes(rawMdl)){
      const y=String(args.y||args.col||"").trim();
      const timeCol=String(args.time||args.timeCol||"").trim();
      const cols=[...new Set([y,...(timeCol?[timeCol]:[])].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const ord=Array.isArray(args.order)?args.order:null;
      const pOrd=args.p!=null?args.p:(ord&&ord[0]!=null?Number(ord[0]):(rawMdl==="ma"?0:(args.lags!=null?Number(args.lags):1)));
      const dOrd=args.d!=null?Number(args.d):(ord&&ord[1]!=null?Number(ord[1]):(rawMdl==="arima"?1:0));
      const qOrd=args.q!=null?Number(args.q):(ord&&ord[2]!=null?Number(ord[2]):(rawMdl==="ar"?0:(rawMdl==="ma"?(args.lags!=null?Number(args.lags):1):1)));
      const r=FinAnalytics.arimaModel(ds,{
        y,timeCol,p:pOrd,d:dOrd,q:qOrd,order:ord,
        maxP:args.maxP??3,maxQ:args.maxQ??2,
        forecastHorizon:args.forecastHorizon??args.horizon??8,
        oosFrac:args.oosFrac??0.2,
      });
      const mObj={
        label:r.model,...r,model:rawMdl,y,
        coefficient:r.xTerm?.coef,se:r.xTerm?.se,t:r.xTerm?.t,p:r.xTerm?.p,stars:r.xTerm?.stars,
        settings:{y,timeCol,model:rawMdl,order:r.order,p:r.p,d:r.d,q:r.q},
      };
      return {estimable:true,input:t.name,total:ds.rows.length,complete:r.n,dropped:ds.rows.length-r.n,...r,model:rawMdl,models:[mObj]};
    }
    const cfg=design(args),cList=clusterColsOf(cfg.clusterCol);
    const cols=[...new Set([cfg.y,cfg.x,...cfg.controls,cfg.idCol,cfg.timeCol,...cList,...feCols(cfg.extraFE),...(cfg.weightCol?[cfg.weightCol]:[])].filter(Boolean))];
    const ds=await loadSubset(t,cols,args.where,ctx.signal);
    const out=fit(ds,args,compare);
    if(out.estimable&&!args.where){
      const params={table:args.table,y:cfg.y,x:cfg.x,controls:cfg.controls,entity:cfg.idCol,time:cfg.timeCol,cluster:cfg.clusterCol};
      if(cfg.model&&cfg.model!=="ols")params.model=cfg.model;
      if(cfg.winsorPct)params.winsorPct=cfg.winsorPct;
      if(args.seType||cfg.seType==="twoway")params.seType=cfg.seType;
      if(cfg.extraFE.length)params.extraFE=cfg.extraFE;
      if(cfg.weightCol)params.weights=cfg.weightCol;
      if(cfg.dropSingletons)params.dropSingletons=true;
      ctx.recipes?.push({version:1,operation:compare?"compare":"estimate",input:t.name,parameters:params,
        expected:out.models.map(m=>({label:m.label,n:m.n,coefficient:m.coefficient,se:m.se})),complete:out.complete});
    }
    return {...out,input:t.name};
  }

  function quantile(sorted,p){
    if(!sorted.length)return NaN;
    const pos=(sorted.length-1)*p,lo=Math.floor(pos);
    return sorted[lo]+(sorted[Math.ceil(pos)]-sorted[lo])*(pos-lo);
  }
  function normalTail(z){
    const x=Math.abs(z)/Math.SQRT2;
    const t=1/(1+0.3275911*x);
    const poly=t*(0.254829592+t*(-0.284496736+t*(1.421413741+t*(-1.453152027+t*1.061405429))));
    return poly*Math.exp(-x*x);
  }

  async function describe(t,args,ctx){
    const cols=Array.isArray(args.columns)&&args.columns.length?args.columns:t.columns.filter(c=>t.numericColumns?.includes(c)).slice(0,25);
    if(!cols.length||cols.length>40)throw Error("请指定 1 至 40 个需要描述性统计的字段。");
    const byGroup=args.byGroup?String(args.byGroup):"";
    const need=[...new Set([...cols,...(byGroup?[byGroup]:[])])];
    const ds=await loadSubset(t,need,args.where,ctx.signal);
    const total=ds.rows.length;
    const completeOnly=Boolean(args.completeOnly);
    const winsorPct=args.winsorPct!=null?Number(args.winsorPct):0;
    if(!Number.isFinite(winsorPct)||winsorPct<0||winsorPct>0.1)throw Error("winsorPct 须在 0 到 0.1 之间。");
    const workRows=completeOnly?ds.rows.filter(r=>cols.every(c=>Number.isFinite(FinAnalytics.asNumber(r[c])))):ds.rows;
    const stats=[];
    const colNums=new Map();
    for(const c of cols){
      let vals=[];
      for(const r of workRows){const n=FinAnalytics.asNumber(r[c]);if(Number.isFinite(n))vals.push(n);}
      const n=vals.length;
      if(!n){stats.push({field:c,label:t.meta?.labels?.[c]||"",n:0,missing:workRows.length});colNums.set(c,[]);continue;}
      const sorted=vals.slice().sort((a,b)=>a-b);
      const binary=sorted.every(v=>v===0||v===1);
      if(winsorPct>0&&!binary){
        const lo=quantile(sorted,winsorPct),hi=quantile(sorted,1-winsorPct);
        vals=vals.map(v=>Math.max(lo,Math.min(hi,v)));
        sorted.splice(0,sorted.length,...vals.slice().sort((a,b)=>a-b));
      }
      colNums.set(c,vals);
      const mean=vals.reduce((a,b)=>a+b,0)/n;
      const sd=n>1?Math.sqrt(vals.reduce((s,v)=>s+(v-mean)**2,0)/(n-1)):0;
      const outliers3sd=sd>0?vals.filter(v=>Math.abs(v-mean)>3*sd).length:0;
      let skewness=0,excessKurtosis=0,jarqueBera=null;
      if(n>=3&&sd>1e-15){
        let m2=0,m3=0,m4=0;
        for(const v of vals){const d=v-mean,d2=d*d;m2+=d2;m3+=d2*d;m4+=d2*d2;}
        m2/=n;m3/=n;m4/=n;
        skewness=m3/Math.pow(m2,1.5);
        excessKurtosis=m4/(m2*m2)-3;
        const jbStat=(n/6)*(skewness*skewness+(excessKurtosis*excessKurtosis)/4);
        const jbP=FinAnalytics.chiSquareTail?FinAnalytics.chiSquareTail(jbStat,2):Math.exp(-jbStat/2);
        jarqueBera={stat:Number(jbStat.toFixed(4)),p:Number(jbP.toFixed(6)),reject5Pct:jbP<0.05};
      }
      const oneSampleMean=args.oneSampleMean!=null&&Number.isFinite(Number(args.oneSampleMean))?Number(args.oneSampleMean):null;
      const oneSampleT=oneSampleMean!=null&&n>=2&&FinAnalytics.tTest?FinAnalytics.tTest(vals,{mu0:oneSampleMean}):null;
      stats.push({
        field:c,label:t.meta?.labels?.[c]||"",n,missing:workRows.length-n,mean,sd,
        skewness:Number(skewness.toFixed(4)),excessKurtosis:Number(excessKurtosis.toFixed(4)),
        ...(jarqueBera?{jarqueBera}:{}),
        ...(oneSampleT?{oneSampleT}:{}),
        min:sorted[0],p1:quantile(sorted,0.01),p25:quantile(sorted,0.25),median:quantile(sorted,0.5),p75:quantile(sorted,0.75),p99:quantile(sorted,0.99),max:sorted[n-1],binary,outliers3sd
      });
    }
    const out={table:t.name,totalRows:total,usedRows:workRows.length,completeOnly,winsorPct,stats};
    if(args.correlations||args.vif){
      const vars=cols.slice(0,15);
      if(vars.length>=2){
        const audit=FinAnalytics.auditDataset({columns:ds.columns,rows:workRows},{y:vars[0],x:vars[1],controls:vars.slice(2)});
        if(args.correlations){
          out.correlations={vars,completeRows:audit.complete,matrix:audit.corr.map(row=>row.map(cell=>({r:Number(cell.r.toFixed(4)),p:Number(cell.p.toFixed(4))})))};
        }
        if(args.vif) out.vif=audit.vif.map(v=>({field:v.name,vif:Number.isFinite(v.vif)?Number(v.vif.toFixed(3)):null}));
      }
    }
    if(byGroup){
      const groups=new Map();
      for(const r of workRows){
        const g=String(r[byGroup]??"").trim();
        if(FinData.isMissing(g))continue;
        if(!groups.has(g))groups.set(g,[]);
        groups.get(g).push(r);
      }
      const keys=[...groups.keys()].sort((a,b)=>{const na=Number(a),nb=Number(b);return Number.isFinite(na)&&Number.isFinite(nb)?na-nb:String(a).localeCompare(String(b));});
      if(keys.length>=2){
        const [g0,g1]=keys.includes("0")&&keys.includes("1")?["0","1"]:keys.slice(0,2);
        const rows0=groups.get(g0),rows1=groups.get(g1);
        out.balance={groupColumn:byGroup,group0:g0,n0Rows:rows0.length,group1:g1,n1Rows:rows1.length,equalVar:Boolean(args.equalVar),variables:cols.map(c=>{
          const v0=rows0.map(r=>FinAnalytics.asNumber(r[c])).filter(Number.isFinite);
          const v1=rows1.map(r=>FinAnalytics.asNumber(r[c])).filter(Number.isFinite);
          if(v0.length<2||v1.length<2)return {field:c,n0:v0.length,n1:v1.length};
          const m0=v0.reduce((a,b)=>a+b,0)/v0.length,m1=v1.reduce((a,b)=>a+b,0)/v1.length;
          const var0=v0.reduce((s,v)=>s+(v-m0)**2,0)/(v0.length-1),var1=v1.reduce((s,v)=>s+(v-m1)**2,0)/(v1.length-1);
          const diff=m1-m0;
          const pooledSd=Math.sqrt((var0+var1)/2);
          if(FinAnalytics.tTest){
            const tt=FinAnalytics.tTest(v1,{sample2:v0,equalVar:Boolean(args.equalVar)});
            return {
              field:c,n0:v0.length,mean0:m0,sd0:Math.sqrt(var0),n1:v1.length,mean1:m1,sd1:Math.sqrt(var1),
              diff,t:tt.t,df:tt.df,p:tt.p,stars:tt.stars,
              welchT:tt.welch.t,welchDf:tt.welch.df,welchP:tt.welch.p,
              pooledT:tt.pooled.t,pooledDf:tt.pooled.df,pooledP:tt.pooled.p,
              varRatioF:tt.varianceTest?.f??null,varRatioP:tt.varianceTest?.p??null,
              smd:pooledSd>0?diff/pooledSd:0
            };
          }
          const se=Math.sqrt(var0/v0.length+var1/v1.length),tStat=se>0?diff/se:0;
          const v0n=var0/v0.length,v1n=var1/v1.length;
          const welchDf=(v0n+v1n)>0?((v0n+v1n)**2)/((v0n**2)/(v0.length-1)+(v1n**2)/(v1.length-1)):(v0.length+v1.length-2);
          const pExact=FinAnalytics.studentTail?FinAnalytics.studentTail(tStat,welchDf):normalTail(tStat);
          return {field:c,n0:v0.length,mean0:m0,sd0:Math.sqrt(var0),n1:v1.length,mean1:m1,sd1:Math.sqrt(var1),diff,t:tStat,df:welchDf,p:pExact,smd:pooledSd>0?diff/pooledSd:0};
        })};

        // Multi-sample (K >= 2, especially K >= 3 groups) comparative summary + One-Way ANOVA F-test & Kruskal-Wallis H-test
        const activeKeys=keys.slice(0,15);
        const multiVars=cols.map(c=>{
          const grpStats=[];
          const allObs=[];
          for(const gk of activeKeys){
            const gRows=groups.get(gk)||[];
            const vals=gRows.map(r=>FinAnalytics.asNumber(r[c])).filter(Number.isFinite);
            if(!vals.length){
              grpStats.push({group:gk,n:0,mean:null,sd:null,median:null});
              continue;
            }
            const srt=vals.slice().sort((a,b)=>a-b);
            const m=vals.reduce((a,b)=>a+b,0)/vals.length;
            const sd=vals.length>1?Math.sqrt(vals.reduce((s,v)=>s+(v-m)**2,0)/(vals.length-1)):0;
            const med=quantile(srt,0.5);
            grpStats.push({group:gk,n:vals.length,mean:Number(m.toFixed(5)),sd:Number(sd.toFixed(5)),median:Number(med.toFixed(5)),_raw:vals});
            for(const v of vals)allObs.push({v,g:gk});
          }
          const validGrps=grpStats.filter(g=>g.n>=2);
          let anovaF=null,anovaDf1=null,anovaDf2=null,anovaP=null,anovaStars="",kwH=null,kwP=null,maxMinSpread=null;
          if(validGrps.length>=2){
            const Ntot=validGrps.reduce((s,g)=>s+g.n,0);
            const grandMean=validGrps.reduce((s,g)=>s+g.n*g.mean,0)/Ntot;
            let ssb=0,ssw=0;
            for(const g of validGrps){
              ssb+=g.n*((g.mean-grandMean)**2);
              for(const v of g._raw)ssw+=(v-g.mean)**2;
            }
            const df1=validGrps.length-1,df2=Ntot-validGrps.length;
            if(df1>=1&&df2>=2&&ssw>1e-18){
              anovaF=Number(((ssb/df1)/(ssw/df2)).toFixed(4));
              anovaDf1=df1;anovaDf2=df2;
              const pF=FinAnalytics.fTail?FinAnalytics.fTail(anovaF,df1,df2):0;
              anovaP=Number(pF.toFixed(6));
              anovaStars=pF<0.01?"***":pF<0.05?"**":pF<0.1?"*":"";
            }
            // Kruskal-Wallis non-parametric rank test (with tie correction)
            if(allObs.length>=validGrps.length*2){
              const ranked=allObs.slice().sort((a,b)=>a.v-b.v);
              const Nkw=ranked.length;
              const rSumByG=new Map();
              let tieTerm=0,i=0;
              while(i<Nkw){
                let j=i+1;
                while(j<Nkw&&ranked[j].v===ranked[i].v)j++;
                const avgRank=(i+1+j)/2;
                const tCnt=j-i;
                if(tCnt>1)tieTerm+=tCnt**3-tCnt;
                for(let k=i;k<j;k++)rSumByG.set(ranked[k].g,(rSumByG.get(ranked[k].g)||0)+avgRank);
                i=j;
              }
              let sumR2N=0;
              for(const g of validGrps){
                const rSum=rSumByG.get(g.group)||0;
                sumR2N+=(rSum*rSum)/g.n;
              }
              const rawH=(12/(Nkw*(Nkw+1)))*sumR2N-3*(Nkw+1);
              const tieDenom=1-tieTerm/Math.max(1,Nkw**3-Nkw);
              if(tieDenom>1e-9){
                kwH=Number(Math.max(0,rawH/tieDenom).toFixed(4));
                kwP=Number((FinAnalytics.chiSquareTail?FinAnalytics.chiSquareTail(kwH,df1):Math.exp(-kwH/2)).toFixed(6));
              }
            }
            const meansOnly=validGrps.map(g=>g.mean);
            maxMinSpread=Number((Math.max(...meansOnly)-Math.min(...meansOnly)).toFixed(5));
          }
          return {
            field:c,
            groups:grpStats.map(({_raw,...rest})=>rest),
            maxMinSpread,
            anovaF,anovaDf1,anovaDf2,anovaP,anovaStars,
            kruskalWallisH:kwH,kruskalWallisP:kwP
          };
        });
        const mdHdr=["变量",...activeKeys.map(k=>`${k} Mean(SD)`),"极差(Max-Min)",keys.length===2?"Welch t (p)":"ANOVA F (p)"];
        const mdSep=[" :--- ",...activeKeys.map(()=>" ---: ")," ---: "," ---: "];
        const mdRows=multiVars.map((mv,idx)=>{
          const gCells=mv.groups.map(g=>g.n>0?`${g.mean.toFixed(4)} (${g.sd.toFixed(4)})`:"—");
          const testCell=keys.length===2&&out.balance?.variables?.[idx]?.t!=null
            ? `${Number(out.balance.variables[idx].t).toFixed(3)}${out.balance.variables[idx].stars||""} (${Number(out.balance.variables[idx].p).toFixed(4)})`
            : (mv.anovaF!=null?`${mv.anovaF.toFixed(3)}${mv.anovaStars} (${mv.anovaP.toFixed(4)})`:"—");
          return `| ${mv.field} | ${gCells.join(" | ")} | ${mv.maxMinSpread!=null?mv.maxMinSpread.toFixed(4):"—"} | ${testCell} |`;
        });
        out.multiGroup={
          groupColumn:byGroup,
          groupCount:keys.length,
          groups:activeKeys.map(k=>({group:k,n:(groups.get(k)||[]).length})),
          variables:multiVars,
          markdownTable:[`| ${mdHdr.join(" | ")} |`,`|${mdSep.join("|")}|`,...mdRows].join("\n")
        };
      }
    }

    // 1-3: Literature & Empirical Plausibility Sanity Diagnosis (detect unit/scale mismatches, ST/financial outliers, sign anomalies)
    const LIT_BOUNDS=[
      {id:"roa",rx:/^(?:roa|总资产净利润率|资产回报率|f050201b)$/i,decRange:[-0.35,0.40],pctRange:[-35,40],typicalMean:[0.01,0.08],litNote:"中国A股非金融上市公司ROA（小数口径）常规均值约 0.03–0.06、标准差约 0.05–0.08（《经济研究》《金融研究》常规1%/99%缩尾基准）"},
      {id:"roe",rx:/^(?:roe|净资产收益率|f050501b)$/i,decRange:[-0.80,0.80],pctRange:[-80,80],typicalMean:[0.03,0.15],litNote:"A股非金融企业ROE（小数口径）常规均值约 0.05–0.11；若极值破±100%通常因净资产趋近零或未剔除ST企业"},
      {id:"lev",rx:/^(?:lev|leverage|资产负债率|负债率|f011201a)$/i,decRange:[0.02,1.05],pctRange:[2,105],typicalMean:[0.35,0.55],nonNegative:true,litNote:"A股非金融上市公司资产负债率（小数口径）常规均值约 0.40–0.50；若 max > 1.0 表明样本中残留资不抵债的 ST/*ST 企业或未做 1%/99% 缩尾，若均值 > 0.70 需排查是否未剔除银行业/金融业"},
      {id:"tobinq",rx:/^(?:tobin_?q|tobinq|托宾q|f100901a)$/i,decRange:[0.5,12],typicalMean:[1.2,3.2],nonNegative:true,litNote:"A股托宾Q常规均值约 1.5–2.6；若 max > 15 常因流通市值口径错配或借壳微盘股未缩尾"},
      {id:"size",rx:/^(?:size|ln_?size|ln_?assets|企业规模|公司规模)$/i,decRange:[18.5,28.5],rawAmountFloor:1e6,typicalMean:[21.0,23.5],nonNegative:true,litNote:"CSMAR 总资产（元）取自然对数 ln(Assets) 后常规均值约 21.8–22.6（区间约 19.5–27.0）；若均值约 12–15 常为万元/百万元单位，若 >10^7 则误用了未取对数的原始资产金额"},
      {id:"age",rx:/^(?:age|firm_?age|企业年龄|成立年限|上市年限)$/i,decRange:[0,120],typicalMean:[1.5,35],nonNegative:true,litNote:"企业年龄须非负（原始年限均值约 10–22 年，ln(Age+1) 均值约 2.3–3.1）"},
      {id:"growth",rx:/^(?:growth|rev_?growth|营业收入增长率|营收增速)$/i,decRange:[-0.95,5.0],pctRange:[-95,500],typicalMean:[0.03,0.28],litNote:"营收增长率（小数口径）缩尾后常规均值约 0.08–0.20；若 max > 10（1000%）说明存在重大资产重组/低基数极端离群值未缩尾"}
    ];
    const sanityAlerts=[];
    const refBench=args.referenceBenchmarks&&typeof args.referenceBenchmarks==="object"?args.referenceBenchmarks:null;
    for(const st of stats){
      if(!st.n)continue;
      const tag=`${st.field} ${st.label||""}`.trim();
      const rule=LIT_BOUNDS.find(b=>b.rx.test(st.field)||b.rx.test(st.label||""));
      if(rule){
        if(rule.nonNegative&&st.min<0){
          sanityAlerts.push({field:st.field,severity:"error",type:"illegal_negative",message:`变量「${st.field}」出现负值（min=${st.min.toFixed(4)}），违背该指标非负经济定义，请核查异常编码（如 -99/-999 缺失占位符）并清洗。`,benchmark:rule.litNote});
        }
        if(rule.rawAmountFloor&&st.mean>=rule.rawAmountFloor){
          sanityAlerts.push({field:st.field,severity:"warning",type:"unlogged_scale",message:`变量「${st.field}」均值高达 ${st.mean.toExponential(2)}，疑似未取自然对数的原始金额，直接入模会导致系数缩小 10^8 倍及强右偏异方差；建议 transform 构造 ln(${st.field})。`,benchmark:rule.litNote});
        }else if(rule.pctRange&&Math.abs(st.mean)>rule.decRange[1]*1.5&&Math.abs(st.mean)<=rule.pctRange[1]){
          sanityAlerts.push({field:st.field,severity:"info",type:"percent_vs_decimal_scale",message:`变量「${st.field}」均值为 ${st.mean.toFixed(3)}（区间 [${st.min.toFixed(2)}, ${st.max.toFixed(2)}]），属于「百分数(%)口径」（与小数口径文献相差 100 倍），与文献对照或解读经济显著性时请乘/除 100 对齐。`,benchmark:rule.litNote});
        }else if(rule.id==="lev"&&st.max>1.05&&st.max<=15){
          sanityAlerts.push({field:st.field,severity:"warning",type:"extreme_leverage_st",message:`资产负债率「${st.field}」最大值达 ${st.max.toFixed(3)} > 1（资不抵债），提示样本尚未剔除 ST/*ST 财务困境企业或尚未执行 1%/99% 缩尾。`,benchmark:rule.litNote});
        }else if(st.max>rule.decRange[1]*3&&(!rule.pctRange||st.max>rule.pctRange[1]*2)){
          sanityAlerts.push({field:st.field,severity:"warning",type:"severe_outlier",message:`变量「${st.field}」极值（max=${st.max.toFixed(3)}，峰度=${st.excessKurtosis}）显著超出文献常规区间，建议先核查单位并执行 1%/99% 缩尾（winsorize）。`,benchmark:rule.litNote});
        }
      }
      if(st.n>=10&&st.sd===0){
        sanityAlerts.push({field:st.field,severity:"error",type:"zero_variance",message:`变量「${st.field}」标准差为 0（全样本常数 ${st.mean}），在回归中将被完全共线剔除。`});
      }
      const extRef=refBench?.[st.field];
      if(extRef&&Number.isFinite(Number(extRef.mean))){
        const refM=Number(extRef.mean);
        const relGap=Math.abs(refM)>1e-9?Math.abs(st.mean-refM)/Math.abs(refM):Math.abs(st.mean-refM);
        const tDiff=st.sd>0?((st.mean-refM)/(st.sd/Math.sqrt(st.n))):0;
        const pDiff=FinAnalytics.studentTail?FinAnalytics.studentTail(tDiff,Math.max(1,st.n-1)):0;
        if(relGap>0.15&&pDiff<0.01){
          const scale100=Math.abs(refM)>1e-9&&(Math.abs(st.mean/(refM*100)-1)<0.15||Math.abs((st.mean*100)/refM-1)<0.15);
          sanityAlerts.push({
            field:st.field,
            severity:scale100?"error":"warning",
            type:scale100?"benchmark_100x_unit_mismatch":"benchmark_drift",
            message:scale100
              ? `与基准文献（mean=${refM}）相比，「${st.field}」当前均值 ${st.mean.toFixed(4)} 恰好相差约 100 倍（百分数 vs 小数口径不一致）！`
              : `与基准文献（mean=${refM}${extRef.source?` · ${extRef.source}`:""}）相比，「${st.field}」当前均值 ${st.mean.toFixed(4)} 偏离 ${(relGap*100).toFixed(1)}%（t=${tDiff.toFixed(2)}, p=${pDiff.toFixed(4)}），请排查样本期间、金融/ST剔除及缩尾规则是否与文献一致。`
          });
        }
      }
    }
    out.sanityCheck={passed:sanityAlerts.filter(a=>a.severity==="error").length===0,alertCount:sanityAlerts.length,alerts:sanityAlerts};
    return out;
  }

  async function timeseries(t,args,ctx){
    const rawKind=String(args.kind||args.mode||"").trim().toLowerCase();
    const y=typeof (args.y??args.col)==="string"?String(args.y??args.col).trim():"";
    const xList=(Array.isArray(args.x)?args.x:Array.isArray(args.factors)?args.factors:(args.x?[args.x]:[])).map(s=>String(s||"").trim()).filter(Boolean);
    const cList=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
    const timeCol=args.time||args.timeCol||"";
    const adfCol=args.adfCol||"";
    const grangerX=args.grangerX||"";
    const wantGarch=Boolean(args.includeGarch||args.garch);
    const wantCoint=Boolean(args.cointegrate||args.cointegration);
    const wantVar=Boolean(args.includeVar||args.var);
    const varCols=Array.isArray(args.vars)?args.vars.map(s=>String(s||"").trim()).filter(Boolean):(Array.isArray(args.columns)?args.columns.map(s=>String(s||"").trim()).filter(Boolean):[]);
    // Stage 2 v5.1 Univariate & Multivariate Time-Series Engines (NO x required!)
    if(["acf_pacf","acf","pacf","correlogram"].includes(rawKind)){
      if(!y)throw Error("timeseries(kind:'acf_pacf') 需要目标序列字段 y。");
      const ds=await loadSubset(t,[y,...(timeCol?[timeCol]:[])],args.where,ctx.signal);
      return {kind:"acf_pacf",input:t.name,...FinAnalytics.acfPacf(ds,{y,timeCol,maxLag:args.maxLag??args.lags??null})};
    }
    if(["arima","arma","ar","ma","box_jenkins"].includes(rawKind)){
      if(!y)throw Error("timeseries(kind:'arima') 需要目标序列字段 y。");
      const ds=await loadSubset(t,[y,...(timeCol?[timeCol]:[])],args.where,ctx.signal);
      const ord=Array.isArray(args.order)?args.order:null;
      const pOrd=args.p!=null?args.p:(ord&&ord[0]!=null?Number(ord[0]):(rawKind==="ma"?0:(args.lags!=null?Number(args.lags):"auto")));
      const dOrd=args.d!=null?Number(args.d):(ord&&ord[1]!=null?Number(ord[1]):(rawKind==="arma"||rawKind==="ar"||rawKind==="ma"?0:(rawKind==="arima"?1:0)));
      const qOrd=args.q!=null?Number(args.q):(ord&&ord[2]!=null?Number(ord[2]):(rawKind==="ar"?0:(rawKind==="ma"?(args.lags!=null?Number(args.lags):1):0)));
      return {kind:"arima",input:t.name,model:"arima",...FinAnalytics.arimaModel(ds,{
        y,timeCol,p:pOrd,d:dOrd,q:qOrd,order:ord,
        maxP:args.maxP??3,maxQ:args.maxQ??2,
        forecastHorizon:args.forecastHorizon??args.horizon??8,
        oosFrac:args.oosFrac??0.2,
      })};
    }
    if(["garch_family","gjr","tarch","egarch","garch_m","garchm","igarch","asymmetric_garch"].includes(rawKind)){
      if(!y)throw Error("timeseries(kind:'garch_family') 需要收益率序列字段 y。");
      const ds=await loadSubset(t,[y,...(timeCol?[timeCol]:[])],args.where,ctx.signal);
      const variant=args.variant||(rawKind==="garchm"?"garch_m":(["gjr","tarch","egarch","garch_m","igarch"].includes(rawKind)?rawKind:"gjr"));
      return {kind:"garch_family",input:t.name,...FinAnalytics.garchFamily(ds,{
        y,timeCol,variant,dist:args.dist||args.distribution||"normal",riskTerm:args.riskTerm||"sd",
        periodsPerYear:args.periodsPerYear??252,
        forecastHorizon:args.forecastHorizon??args.horizon??10,
      })};
    }
    if(["johansen","johansen_cointegration","vecrank","vecm"].includes(rawKind)){
      const vUse=varCols.length>=2?varCols:[y,...xList].filter(Boolean);
      if(vUse.length<2)throw Error("timeseries(kind:'johansen') 需要至少 2 个序列字段 vars（或 y + x）。");
      const ds=await loadSubset(t,[...new Set([...vUse,...(timeCol?[timeCol]:[])])],args.where,ctx.signal);
      return {kind:"johansen",input:t.name,...FinAnalytics.johansenCointegration(ds,{
        vars:vUse,timeCol,lags:args.lags??2,detTrend:args.detTrend||args.trend||"constant",
      })};
    }
    if(["dcc_garch","mgarch","dcc","multivariate_garch"].includes(rawKind)){
      const vUse=varCols.length>=2?varCols:[y,...xList].filter(Boolean);
      if(vUse.length<2)throw Error("timeseries(kind:'dcc_garch') 需要至少 2 个收益率序列字段 vars。");
      const ds=await loadSubset(t,[...new Set([...vUse,...(timeCol?[timeCol]:[])])],args.where,ctx.signal);
      return {kind:"dcc_garch",input:t.name,...FinAnalytics.dccGarch(ds,{
        vars:vUse,timeCol,weights:args.weights??null,periodsPerYear:args.periodsPerYear??252,
      })};
    }
    if(["vol_triplet","voltriplet","amihud","volatility_triplet"].includes(rawKind)){
      const rCol=String(args.retCol||y||"").trim();
      const mCol=String(args.marketRetCol||args.mktCol||"").trim();
      const vCol=String(args.volumeCol||args.volCol||"").trim();
      const gCol=String(args.groupCol||args.group||"").trim();
      const rfC=String(args.rfCol||"").trim();
      if(!rCol)throw Error("timeseries(kind:'vol_triplet') 需要收益率字段 retCol 或 y。");
      const ds=await loadSubset(t,[...new Set([rCol,mCol,vCol,gCol,rfC,timeCol].filter(Boolean))],args.where,ctx.signal);
      return {kind:"vol_triplet",input:t.name,...FinAnalytics.volTriplet(ds,{
        retCol:rCol,marketRetCol:mCol,volumeCol:vCol,groupCol:gCol,rfCol:rfC,
      })};
    }
    if(!y&&wantVar&&varCols.length>=2){
      const ds=await loadSubset(t,[...new Set([...varCols,...(timeCol?[timeCol]:[])])],args.where,ctx.signal);
      return {input:t.name,var:FinAnalytics.varAnalysis(ds,{vars:varCols,timeCol,lags:args.varLags??args.lags??"auto",maxLags:args.maxLags??4,horizon:args.horizon??10,bootstrapRuns:args.bootstrapRuns??120,seed:args.seed})};
    }
    if(!y)throw Error("timeseries 需要有效的因变量 y。");
    if(!xList.length&&wantGarch){
      const ds=await loadSubset(t,[y,...(timeCol?[timeCol]:[])],args.where,ctx.signal);
      return {input:t.name,garch:FinAnalytics.garch11(ds,{y,timeCol,meanModel:args.meanModel,periodsPerYear:args.periodsPerYear,forecastHorizon:args.forecastHorizon})};
    }
    if(!xList.length)throw Error("timeseries 需要 y 和至少一个解释变量/因子 x（如 ['mkt_rf','smb','hml']），或传 includeGarch:true / includeVar:true。");
    const need=[...new Set([y,...xList,...cList,...varCols,timeCol,adfCol,grangerX].filter(Boolean))];
    const ds=await loadSubset(t,need,args.where,ctx.signal);
    const res=FinAnalytics.timeSeriesAnalysis(ds,{
      y,x:xList,controls:cList,timeCol,
      hacLags:args.hacLags??args.maxLags??null,
      lbLags:args.lbLags??args.ljungBoxLags??6,
      archLags:args.archLags??4,
      periodsPerYear:args.periodsPerYear??null,
      includeAdf:Boolean(args.includeAdf||args.adf||adfCol),
      adfCol,
      grangerX,
      grangerLags:args.grangerLags??2,
      winsorPct:args.winsorPct!=null?Number(args.winsorPct):0,
    });
    const extra={};
    if(wantGarch){
      try{extra.garch=FinAnalytics.garch11(ds,{y,timeCol,meanModel:args.meanModel,periodsPerYear:args.periodsPerYear??res.periodsPerYear,forecastHorizon:args.forecastHorizon});}catch(e){extra.garchError=e.message;}
    }
    if(wantCoint){
      try{extra.cointegration=FinAnalytics.cointegration(ds,{y,x:xList,timeCol,trend:args.trend,maxLag:args.maxLag,ecmLags:args.ecmLags});}catch(e){extra.cointegrationError=e.message;}
    }
    if(wantVar){
      const vUse=varCols.length>=2?varCols:[y,...xList].slice(0,6);
      try{extra.var=FinAnalytics.varAnalysis(ds,{vars:vUse,timeCol,lags:args.varLags??args.lags??"auto",maxLags:args.maxLags??4,horizon:args.horizon??10,bootstrapRuns:args.bootstrapRuns??120,seed:args.seed});}catch(e){extra.varError=e.message;}
    }
    return {input:t.name,...res,...extra};
  }

  async function robustness(t,args,ctx){
    const rawKind=String(args.kind||"").trim();
    const kindNorm=rawKind.toLowerCase();
    if(rawKind==="timeseries"||rawKind==="tsDiagnostics"||rawKind==="factorModel"){
      return {kind:rawKind,...(await timeseries(t,args,ctx))};
    }
    // Staggered DID Suite: csdid | sunab | bacon
    if(["csdid","cs","callaway_santanna","sunab","sun_abraham","iw","bacon","goodman_bacon","bacon_decomp"].includes(kindNorm)){
      const est=kindNorm.startsWith("cs")||kindNorm==="callaway_santanna"?"csdid":(kindNorm.startsWith("sun")||kindNorm==="iw"?"sunab":"bacon");
      const controls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const extraFE=Array.isArray(args.extraFE)?args.extraFE.map(s=>String(s||"").trim()).filter(Boolean):[];
      const idCol=args.entity||args.id||args.idCol||"";
      const timeCol=args.time||args.timeCol||"";
      const eventTimeCol=args.eventTime||args.eventTimeCol||"";
      const treatmentCol=args.treatment||args.treatmentCol||args.x||"";
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const cols=[...new Set([args.y,idCol,timeCol,eventTimeCol,treatmentCol,...controls,...cList,...feCols(extraFE)].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const res=FinAnalytics.staggeredDid(ds,{
        estimator:est,y:args.y,idCol,timeCol,eventTimeCol,treatmentCol,controls,extraFE,
        clusterCol:cList.length>=2?cList:(cList[0]||""),seType:args.seType||(cList.length>=2?"twoway":"cluster"),
        controlGroup:args.controlGroup,method:args.method,basePeriod:args.basePeriod,
        bootReps:args.bootReps,pre:args.pre,post:args.post,ref:args.ref,binEndpoints:args.binEndpoints!==false,seed:args.seed,
      });
      return {kind:est,input:t.name,...res};
    }
    // Oster (2019) OVB Bounds & Cinelli-Hazlett RV
    if(["oster","osterbounds","ovb"].includes(kindNorm)){
      const cfg=design(args);
      const cList=clusterColsOf(cfg.clusterCol);
      const cols=[...new Set([cfg.y,cfg.x,...cfg.controls,cfg.idCol,cfg.timeCol,...cList,...feCols(cfg.extraFE)].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const res=FinAnalytics.osterBounds(ds,{
        ...cfg,rMax:args.rMax,rMaxMultiplier:args.rMaxMultiplier??1.3,delta:args.delta??1.0,betaNull:args.betaNull??0,feInBaseline:args.feInBaseline!==false,
      });
      return {kind:"oster",input:t.name,...res};
    }
    // PSM & Entropy Balancing
    if(["psm","psmmatch","matching","ebalance","entropybalance","ebal"].includes(kindNorm)){
      const isPsm=kindNorm.startsWith("psm")||kindNorm==="matching";
      const y=String(args.y||"").trim();
      const treatment=String(args.treatment||args.x||"").trim();
      const covariates=Array.isArray(args.covariates)&&args.covariates.length?args.covariates.map(s=>String(s||"").trim()).filter(Boolean):(Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[]);
      const controls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const extraFE=Array.isArray(args.extraFE)?args.extraFE.map(s=>String(s||"").trim()).filter(Boolean):[];
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const exactParts=args.exactBy?String(args.exactBy).split("#").map(s=>s.trim()).filter(Boolean):[];
      const cols=[...new Set([y,treatment,...covariates,...controls,args.entity||args.id||"",args.time||"",...cList,...feCols(extraFE),...exactParts].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const commonCfg={
        y,treatment,covariates,controls,
        idCol:args.entity||args.id||"",timeCol:args.time||"",
        entityFE:Boolean(args.entity||args.id),timeFE:Boolean(args.time),extraFE,
        clusterCol:cList.length>=2?cList:(cList[0]||""),seType:args.seType||(cList.length>=2?"twoway":cList.length?"cluster":"hc1"),
      };
      if(isPsm){
        return {kind:"psm",input:t.name,...FinAnalytics.psmMatch(ds,{...commonCfg,method:args.method||"ps",k:args.k,caliper:args.caliper,withReplacement:args.withReplacement!==false,commonSupport:args.commonSupport!==false,exactBy:args.exactBy||""})};
      }
      return {kind:"ebalance",input:t.name,...FinAnalytics.entropyBalance(ds,{...commonCfg,moments:args.moments??1,tol:args.tol??1e-7,maxIter:args.maxIter??200})};
    }
    // GARCH(1,1) QML
    if(["garch","garch11"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const timeCol=args.time||args.timeCol||"";
      const ds=await loadSubset(t,[y,...(timeCol?[timeCol]:[])],args.where,ctx.signal);
      return {kind:"garch",input:t.name,...FinAnalytics.garch11(ds,{y,timeCol,meanModel:args.meanModel,periodsPerYear:args.periodsPerYear,forecastHorizon:args.forecastHorizon})};
    }
    // Multivariate Johansen ML Cointegration Rank Test
    if(["johansen","johansen_cointegration","vecrank","vecm"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const xList=(Array.isArray(args.x)?args.x:(args.x?[args.x]:[])).map(s=>String(s||"").trim()).filter(Boolean);
      const vList=Array.isArray(args.vars)&&args.vars.length>=2?args.vars.map(s=>String(s||"").trim()).filter(Boolean):[y,...xList].filter(Boolean);
      const timeCol=args.time||args.timeCol||"";
      const ds=await loadSubset(t,[...new Set([...vList,...(timeCol?[timeCol]:[])])],args.where,ctx.signal);
      return {kind:"johansen",input:t.name,...FinAnalytics.johansenCointegration(ds,{vars:vList,timeCol,lags:args.lags??2,detTrend:args.detTrend||args.trend||"constant"})};
    }
    // Engle-Granger Cointegration + ECM
    if(["cointegration","englegranger","eg","ecm"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const xList=(Array.isArray(args.x)?args.x:(args.x?[args.x]:[])).map(s=>String(s||"").trim()).filter(Boolean);
      const timeCol=args.time||args.timeCol||"";
      const ds=await loadSubset(t,[...new Set([y,...xList,...(timeCol?[timeCol]:[])])],args.where,ctx.signal);
      return {kind:"cointegration",input:t.name,...FinAnalytics.cointegration(ds,{y,x:xList,timeCol,trend:args.trend,maxLag:args.maxLag,ecmLags:args.ecmLags})};
    }
    // Regression Discontinuity Design (Sharp & Fuzzy RDD)
    if(["rdd","rd","sharp_rdd","fuzzy_rdd","regression_discontinuity"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const xCol=String(args.x||args.xCol||args.running||args.forcing||"").trim();
      const treatCol=String(args.treatCol||args.treatment||args.d||"").trim();
      const controls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const cols=[...new Set([y,xCol,treatCol,...controls,...cList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"rdd",input:t.name,...FinAnalytics.rddEstimate(ds,{
        y,x:xCol,cutoff:args.cutoff??args.c??0,treatCol,
        bandwidth:args.bandwidth??args.h??null,poly:args.poly??args.order??1,
        kernel:args.kernel||"triangular",controls,clusterCol:cList[0]||"",
        seType:args.seType||(cList.length?"cluster":"hc1"),bwMultipliers:args.bwMultipliers,
      })};
    }
    // Synthetic Control Method (Abadie-Diamond-Hainmueller 2010/2015)
    if(["synth","scm","synthetic_control","synthcontrol"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const idCol=String(args.entity||args.id||args.idCol||"").trim();
      const timeCol=String(args.time||args.timeCol||"").trim();
      const covariates=Array.isArray(args.covariates)&&args.covariates.length
        ?args.covariates.map(s=>String(s||"").trim()).filter(Boolean)
        :(Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[]);
      const cols=[...new Set([y,idCol,timeCol,...covariates].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"synth",input:t.name,...FinAnalytics.synthControl(ds,{
        y,idCol,timeCol,
        treatedUnit:args.treatedUnit??args.treated??args.unit,
        treatmentTime:args.treatmentTime??args.eventTime??args.t0,
        covariates,maxPlacebos:args.maxPlacebos,
        standardizePredictors:args.standardizePredictors!==false,
        preRmspeFilterRatio:args.preRmspeFilterRatio??null,
      })};
    }
    // Structural / Recursive VAR(p) + Orthogonalized IRF + FEVD + Granger
    if(["var","svar","irf","fevd","var_irf"].includes(kindNorm)){
      const rawVars=Array.isArray(args.vars)&&args.vars.length
        ?args.vars.map(s=>String(s||"").trim()).filter(Boolean)
        :[args.y,...(Array.isArray(args.x)?args.x:(args.x?[args.x]:[]))].map(s=>String(s||"").trim()).filter(Boolean);
      const timeCol=args.time||args.timeCol||"";
      const cols=[...new Set([...rawVars,...(timeCol?[timeCol]:[])])];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"var",input:t.name,...FinAnalytics.varAnalysis(ds,{
        vars:rawVars,timeCol,lags:args.lags??"auto",maxLags:args.maxLags??4,
        horizon:args.horizon??10,bootstrapRuns:args.bootstrapRuns??120,seed:args.seed,
      })};
    }
    // Dynamic Panel GMM via robustness shortcut
    if(["gmm","sys_gmm","system_gmm","diff_gmm","difference_gmm","dynamic_gmm","ab_gmm","xtabond2"].includes(kindNorm)){
      const res=await estimate(t,{...args,model:kindNorm},ctx,false);
      return {kind:"gmm",...res};
    }
    // Fisher Permutation / Randomization Inference (Young 2019 QJE ritest)
    if(["ri","ritest","randomization_inference","randomizationinference","permutation","fisher"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const xIn=args.x;
      const xList=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const explicitTreat=String(args.treat||args.treatment||args.d||"").trim();
      const treat=explicitTreat||xList[0]||"";
      const ctrlRaw=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const controls=[...new Set([...(explicitTreat?xList:xList.slice(1)),...ctrlRaw])].filter(c=>c!==y&&c!==treat);
      const feArr=[...new Set([
        ...(Array.isArray(args.fe)?args.fe:(args.fe?[args.fe]:[])),
        ...(args.entity||args.id||args.idCol?[args.entity||args.id||args.idCol]:[]),
        ...(args.time||args.timeCol?[args.time||args.timeCol]:[]),
        ...(Array.isArray(args.extraFE)?args.extraFE:[]),
      ].map(s=>String(s||"").trim()).filter(Boolean))];
      const cList=clusterColsOf(args.clusterCol||args.cluster);
      const clusterCol=cList[0]||null;
      const cols=[...new Set([y,treat,...controls,...feCols(feArr),...(clusterCol?[clusterCol]:[])].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {
        kind:"ri",
        input:t.name,
        ...FinAnalytics.randomizationInference(ds,{
          y,treat,controls,fe:feArr,clusterCol,
          seType:args.seType||"",
          nPerms:args.nPerms??args.reps??300,
          seed:args.seed??42,
          twoSided:args.twoSided!==false,
        }),
      };
    }
    // Cluster-Adjusted Statistical Power & Minimum Detectable Effect (MDE)
    if(["power","mde","power_mde","powermde","sample_size"].includes(kindNorm)){
      let nVal=args.n??null;
      let outcomeSd=args.outcomeSd??null;
      if(t&&typeof t==="object"&&Array.isArray(t.columns)){
        if(nVal==null&&args.clusters==null&&args.mde==null)nVal=t.rowCount;
        if(args.y&&outcomeSd==null&&t.columns.includes(args.y)){
          const ds=await loadSubset(t,[args.y],args.where,ctx.signal);
          const vals=ds.rows.map(r=>FinAnalytics.asNumber(r[args.y])).filter(Number.isFinite);
          if(vals.length>=2){
            const mu=vals.reduce((a,b)=>a+b,0)/vals.length;
            outcomeSd=Math.sqrt(vals.reduce((s,v)=>s+(v-mu)**2,0)/(vals.length-1));
          }
        }
      }
      return {
        kind:"power",
        ...(t?.name?{input:t.name}:{}),
        ...FinAnalytics.powerMDE({
          n:nVal,
          clusters:args.clusters??null,
          clusterSize:args.clusterSize??null,
          icc:args.icc??0,
          r2:args.r2??0,
          treatShare:args.treatShare??0.5,
          alpha:args.alpha??0.05,
          power:args.power??0.80,
          mde:args.mde??null,
          outcomeSd:outcomeSd??1,
          twoSided:args.twoSided!==false,
        }),
      };
    }
    // Stage 2 v5.1 Panel Diagnostics, OLS Diagnostics, PCA, MLE Triple Test & Bartik SSIV
    if(["hausman","hausman_test","fe_vs_re","mundlak"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const idCol=String(args.entity||args.entityCol||args.id||args.idCol||"").trim();
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const cols=[...new Set([y,...xRaw,...rawCtrls,idCol,...cList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"hausman",input:t.name,...FinAnalytics.hausmanTest(ds,{y,x:xRaw,controls:rawCtrls,idCol,clusterCol:cList[0]||""})};
    }
    if(["bplm","bp_lm","breusch_pagan_lm","re_vs_ols","xttest0"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const idCol=String(args.entity||args.entityCol||args.id||args.idCol||"").trim();
      const cols=[...new Set([y,...xRaw,...rawCtrls,idCol].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"bplm",input:t.name,...FinAnalytics.bpLmTest(ds,{y,x:xRaw,controls:rawCtrls,idCol})};
    }
    if(["xtsum","xt_sum","panel_variance","within_between"].includes(kindNorm)){
      const idCol=String(args.entity||args.entityCol||args.id||args.idCol||"").trim();
      const vCols=(Array.isArray(args.columns)&&args.columns.length?args.columns:(Array.isArray(args.vars)&&args.vars.length?args.vars:(Array.isArray(args.x)?args.x:(args.x?[args.x]:t.columns.filter(c=>c!==idCol&&t.numericColumns?.includes(c)).slice(0,15))))).map(s=>String(s||"").trim()).filter(Boolean);
      const cols=[...new Set([idCol,...vCols].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"xtsum",input:t.name,...FinAnalytics.xtsum(ds,{columns:vCols,idCol})};
    }
    if(["white_reset","white","reset","ols_diagnostics","ushape","u_shape","lind_mehlum","oos_r2","oosr2","gu_kelly_xiu","vi"].includes(kindNorm)){
      const y=String(args.y||"").trim();
      const xIn=args.x??args.treatment;
      const xRaw=Array.isArray(xIn)?xIn.map(s=>String(s||"").trim()).filter(Boolean):(typeof xIn==="string"&&xIn.trim()?[xIn.trim()]:[]);
      const rawCtrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
      const cList=clusterColsOf(args.cluster||args.clusterCol);
      const modeMap={white_reset:"white_reset",white:"white",reset:"reset",ols_diagnostics:"all",ushape:"ushape",u_shape:"ushape",lind_mehlum:"ushape",oos_r2:"oos_r2",oosr2:"oos_r2",gu_kelly_xiu:"oos_r2",vi:"oos_r2"};
      const canonKind=modeMap[kindNorm]==="ushape"?"ushape":(modeMap[kindNorm]==="oos_r2"?"oos_r2":"white_reset");
      const extraQuad=[args.quadVar,args.quadSqVar].map(s=>String(s||"").trim()).filter(Boolean);
      const cols=[...new Set([y,...xRaw,...rawCtrls,...extraQuad,...cList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:canonKind,input:t.name,...FinAnalytics.olsDiagnostics(ds,{
        y,x:xRaw,controls:rawCtrls,seType:args.seType||"hc1",clusterCol:cList.length>=2?cList:(cList[0]||""),
        quadVar:args.quadVar||"",quadSqVar:args.quadSqVar||"",
        testRows:args.testRows??null,trainFrac:args.trainFrac??0.7,
        resetPowers:args.resetPowers??[2,3],mode:modeMap[kindNorm]||"all",
      })};
    }
    if(["pca","principal_components","kmo","bartlett"].includes(kindNorm)){
      const vCols=(Array.isArray(args.columns)&&args.columns.length?args.columns:(Array.isArray(args.vars)&&args.vars.length?args.vars:(Array.isArray(args.x)?args.x:t.columns.filter(c=>t.numericColumns?.includes(c)).slice(0,20)))).map(s=>String(s||"").trim()).filter(Boolean);
      const ds=await loadSubset(t,vCols,args.where,ctx.signal);
      return {kind:"pca",input:t.name,...FinAnalytics.pcaAnalysis(ds,{
        columns:vCols,standardize:args.standardize!==false,
        minEigen:args.minEigen??1,cumVarTarget:args.cumVarTarget??0.80,
        nComponents:args.nComponents??null,includeScores:args.includeScores!==false,
      })};
    }
    if(["mle_triple","wald_lr_lm","triple_test","mle_test"].includes(kindNorm)){
      if(t&&typeof t==="object"&&Array.isArray(t.columns)&&args.y){
        const y=String(args.y||"").trim();
        const xRaw=Array.isArray(args.x)?args.x.map(s=>String(s||"").trim()).filter(Boolean):(args.x?[String(args.x).trim()]:[]);
        const ctrls=Array.isArray(args.controls)?args.controls.map(s=>String(s||"").trim()).filter(Boolean):[];
        const rVars=Array.isArray(args.restrictVars)?args.restrictVars.map(s=>String(s||"").trim()).filter(Boolean):(args.restrictVars?[String(args.restrictVars).trim()]:[]);
        const ds=await loadSubset(t,[...new Set([y,...xRaw,...ctrls,...rVars].filter(Boolean))],args.where,ctx.signal);
        return {kind:"mle_triple",input:t.name,...FinAnalytics.mleTripleTest({...args,dataset:ds,y,x:xRaw,controls:ctrls,restrictVars:rVars})};
      }
      return {kind:"mle_triple",...FinAnalytics.mleTripleTest(args)};
    }
    if(["bartik","bartik_iv","shift_share","shiftshare","ssaggregate"].includes(kindNorm)){
      const res=await estimate(t,{...args,model:"bartik"},ctx,false);
      return {kind:"bartik",...res};
    }
    if(["acf_pacf","arima","garch_family","gjr","tarch","egarch","garch_m","igarch","dcc_garch","vol_triplet"].includes(kindNorm)){
      return timeseries(t,{...args,kind:kindNorm},ctx);
    }
    if(!["eventStudy","lag","heterogeneity","mediation","iv","placebo"].includes(rawKind)){
      throw Error("未知稳健性检验类型：" + rawKind + "。支持 eventStudy / csdid / sunab / bacon / rdd / synth / var / gmm / ri / power / oster / psm / ebalance / iv / bartik / hausman / bplm / xtsum / white_reset / ushape / oos_r2 / pca / mle_triple / lag / heterogeneity / mediation / placebo / garch / garch_family / dcc_garch / acf_pacf / arima / vol_triplet / cointegration / tsDiagnostics。");
    }
    if(rawKind==="eventStudy"){
      const controls=Array.isArray(args.controls)?args.controls:[];
      const extraFE=Array.isArray(args.extraFE)?args.extraFE.map(s=>String(s||"").trim()).filter(Boolean):[];
      const treatmentCol=args.treatment||args.x||"";
      const eventTimeCol=args.eventTime||"";
      const idCol=args.entity||args.id||"";
      const timeCol=args.time||"";
      const cList=clusterColsOf(args.cluster||idCol);
      const winsorPct=args.winsorPct!=null?Number(args.winsorPct):(args.winsor?0.01:0);
      const cols=[...new Set([args.y,idCol,timeCol,treatmentCol,eventTimeCol,...cList,...controls,...feCols(extraFE)].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      const res=FinAnalytics.eventStudy(ds,{y:args.y,idCol,timeCol,treatmentCol,eventTimeCol,controls,extraFE,seType:args.seType||"cluster",clusterCol:cList[0]||idCol,winsorPct,pre:args.pre,post:args.post,ref:args.ref,binEndpoints:args.binEndpoints!==false});
      return {kind:rawKind,input:t.name,...res};
    }
    const cfg=design(args);
    const cList=clusterColsOf(cfg.clusterCol);
    const ivList=rawKind==="iv"?(Array.isArray(args.iv)?args.iv:[args.iv]).map(s=>String(s||"").trim()).filter(Boolean):[];
    const extra=rawKind==="heterogeneity"?[args.group]:rawKind==="mediation"?[args.mediator]:rawKind==="iv"?ivList:[];
    if((rawKind==="heterogeneity"&&!args.group)||(rawKind==="mediation"&&!args.mediator)||(rawKind==="iv"&&!ivList.length)){
      throw Error("该检验缺少必需参数（group / mediator / iv）。");
    }
    const cols=[...new Set([cfg.y,cfg.x,...cfg.controls,cfg.idCol,cfg.timeCol,...cList,...feCols(cfg.extraFE),...extra].filter(Boolean))];
    const ds=await loadSubset(t,cols,args.where,ctx.signal);
    if(rawKind==="lag"){
      const r=FinAnalytics.regressLagged(ds,cfg);
      return {
        kind:rawKind,input:t.name,label:"滞后解释变量",lagCol:r.lagCol,n:r.n,coefficient:r.xTerm.coef,se:r.xTerm.se,t:r.xTerm.t,p:r.xTerm.p,stars:r.xTerm.stars,
        ci95:[r.xTerm.lo,r.xTerm.hi],seType:r.seType,clusters:r.nClusters,
        ...(r.clusterCounts?{clusterCounts:r.clusterCounts}:{}),
        entityFE:Boolean(cfg.entityFE&&cfg.idCol),timeFE:Boolean(cfg.timeFE&&cfg.timeCol),extraFE:[...cfg.extraFE],
        entityCol:cfg.idCol||"",timeCol:cfg.timeCol||"",
        clusterCol:Array.isArray(cfg.clusterCol)?[...cfg.clusterCol]:(cfg.clusterCol||""),
        r2:r.r2,adjustedR2:r.adjustedR2,withinR2:r.withinR2,omitted:r.omitted,terms:r.terms,settings:cfg
      };
    }
    if(rawKind==="heterogeneity"){
      return {kind:rawKind,input:t.name,...FinAnalytics.regressHeterogeneity(ds,cfg,args.group)};
    }
    if(rawKind==="mediation"){
      return {kind:rawKind,input:t.name,...FinAnalytics.regressMediation(ds,cfg,args.mediator)};
    }
    if(rawKind==="iv"){
      const r=FinAnalytics.regressIV(ds,cfg,ivList.length===1?ivList[0]:ivList);
      return {
        kind:rawKind,input:t.name,label:"2SLS (IV)",
        entityFE:Boolean(cfg.entityFE&&cfg.idCol),timeFE:Boolean(cfg.timeFE&&cfg.timeCol),extraFE:[...cfg.extraFE],
        entityCol:cfg.idCol||"",timeCol:cfg.timeCol||"",
        clusterCol:Array.isArray(cfg.clusterCol)?[...cfg.clusterCol]:(cfg.clusterCol||""),
        settings:cfg,...r
      };
    }
    const runs=Math.max(40,Math.min(300,Math.trunc(Number(args.runs)||160)));
    const p=FinAnalytics.runPlacebo(ds,cfg,runs);
    return {kind:rawKind,input:t.name,runs:p.runs,trueCoef:p.trueCoef,placeboMean:p.mean,placeboSd:p.sd,empiricalP:p.empiricalP};
  }

  async function assetPricing(t,args,ctx){
    const rawKind=String(args.kind||"famaMacBeth").trim().toLowerCase();
    if(["famamacbeth","fama_macbeth","fm"].includes(rawKind)){
      const y=String(args.y||args.retCol||"").trim();
      const idCol=String(args.idCol||args.entity||args.id||"").trim();
      const timeCol=String(args.timeCol||args.time||"").trim();
      const xList=(Array.isArray(args.x)?args.x:Array.isArray(args.factors)?args.factors:(args.x?[args.x]:[])).map(s=>String(s||"").trim()).filter(Boolean);
      const cols=[...new Set([y,timeCol,...(idCol?[idCol]:[]),...xList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"famaMacBeth",input:t.name,...FinAnalytics.famaMacBeth(ds,{
        y,idCol,timeCol,x:xList,mode:args.mode||(args.factors?"twoPass":"characteristics"),
        hacLags:args.hacLags??args.maxLags??null,shanken:args.shanken!==false,
        rollingWindow:args.rollingWindow??null,
        minObsPerPeriod:args.minObsPerPeriod,minPeriodsPerAsset:args.minPeriodsPerAsset,winsorPct:args.winsorPct??0,
      })};
    }
    if(["construct_factors","constructfactors","ff_factors","build_factors"].includes(rawKind)){
      const timeCol=String(args.timeCol||args.time||"").trim();
      const retCol=String(args.retCol||args.ret||args.y||"").trim();
      const sizeCol=String(args.sizeCol||args.size||args.meCol||"").trim();
      const bmCol=String(args.bmCol||args.bm||"").trim();
      const momCol=String(args.momCol||args.mom||"").trim();
      const weightCol=String(args.weightCol||args.weights||"").trim();
      const cols=[...new Set([timeCol,retCol,sizeCol,bmCol,momCol,weightCol].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"construct_factors",input:t.name,...FinAnalytics.constructFactors(ds,{
        timeCol,retCol,sizeCol,bmCol,momCol,weightCol,
        weighting:args.weighting||"value",minStocksPerPeriod:args.minStocksPerPeriod??12,
      })};
    }
    if(["portfoliosort","portfolio_sort","sort","decile","quintile"].includes(rawKind)){
      const retCol=String(args.retCol||args.y||"").trim();
      const timeCol=String(args.timeCol||args.time||"").trim();
      const sortCol=String(args.sortCol||args.x||"").trim();
      const sortCol2=String(args.sortCol2||"").trim();
      const weightCol=String(args.weightCol||args.weights||"").trim();
      const rfCol=String(args.rfCol||"").trim();
      const fList=(Array.isArray(args.factors)?args.factors:(args.factors?[args.factors]:[])).map(s=>String(s||"").trim()).filter(Boolean);
      const cols=[...new Set([retCol,timeCol,sortCol,sortCol2,weightCol,rfCol,...fList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"portfolioSort",input:t.name,...FinAnalytics.portfolioSort(ds,{
        retCol,timeCol,sortCol,sortCol2,weightCol,nGroups:args.nGroups,nGroups2:args.nGroups2,
        sortType:args.sortType,factors:fList,rfCol,periodsPerYear:args.periodsPerYear,hacLags:args.hacLags??null,
      })};
    }
    if(["grs","grstest","grs_test"].includes(rawKind)){
      const pList=Array.isArray(args.portfolios)?args.portfolios.map(s=>String(s||"").trim()).filter(Boolean):[];
      const fList=(Array.isArray(args.factors)?args.factors:(args.factors?[args.factors]:[])).map(s=>String(s||"").trim()).filter(Boolean);
      const retCol=String(args.retCol||args.y||"").trim();
      const portfolioCol=String(args.portfolioCol||args.portfolio||"").trim();
      const timeCol=String(args.timeCol||args.time||"").trim();
      const rfCol=String(args.rfCol||"").trim();
      const cols=[...new Set([...pList,...fList,retCol,portfolioCol,timeCol,rfCol].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"grs",input:t.name,...FinAnalytics.grsTest(ds,{portfolios:pList,factors:fList,retCol,portfolioCol,timeCol,rfCol})};
    }
    if(["marketeventstudy","market_event_study","car","bhar","event_car"].includes(rawKind)){
      const idCol=String(args.idCol||args.entity||args.id||"").trim();
      const dateCol=String(args.dateCol||args.timeCol||args.time||"").trim();
      const retCol=String(args.retCol||args.y||"").trim();
      const marketRetCol=String(args.marketRetCol||args.mktCol||"").trim();
      const eventDateCol=String(args.eventDateCol||args.eventDate||"").trim();
      const relDayCol=String(args.relDayCol||args.relDay||"").trim();
      const fList=(Array.isArray(args.factors)?args.factors:(args.factors?[args.factors]:[])).map(s=>String(s||"").trim()).filter(Boolean);
      const cols=[...new Set([idCol,dateCol,retCol,marketRetCol,eventDateCol,relDayCol,...fList].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {kind:"marketEventStudy",input:t.name,...FinAnalytics.marketEventStudy(ds,{
        idCol,dateCol,retCol,marketRetCol,eventDateCol,relDayCol,factors:fList,model:args.model,
        estWindow:args.estWindow,eventWindow:args.eventWindow,minEstObs:args.minEstObs,kolariPynnonen:args.kolariPynnonen!==false,
      })};
    }
    if(["factor_attribution","factorattribution","brinson","attribution"].includes(rawKind)){
      if(Array.isArray(args.sectors)||Array.isArray(args.returns)){
        return {kind:"factor_attribution",...(t?.name?{input:t.name}:{}),...FinAnalytics.factorAttribution(args)};
      }
      const retCol=String(args.returnCol||args.retCol||args.y||"").trim();
      const fCols=(Array.isArray(args.factorCols)?args.factorCols:(Array.isArray(args.factors)?args.factors:(Array.isArray(args.x)?args.x:[]))).map(s=>String(s||"").trim()).filter(Boolean);
      const benchCol=String(args.benchmarkCol||args.benchCol||"").trim();
      const rfCol=String(args.rfCol||"").trim();
      const cols=[...new Set([retCol,...fCols,benchCol,rfCol].filter(Boolean))];
      const ds=await loadSubset(t,cols,args.where,ctx.signal);
      return {
        kind:"factor_attribution",
        input:t.name,
        ...FinAnalytics.factorAttribution({
          rows:ds.rows,returnCol:retCol,factorCols:fCols,benchmarkCol:benchCol,rfCol,
          rf:args.rf??0,rfAnnual:args.rfAnnual??null,periodsPerYear:args.periodsPerYear??12,hacLags:args.hacLags??null,
        }),
      };
    }
    throw Error("未知资产定价检验类型：" + args.kind + "。支持 famaMacBeth / portfolioSort / grs / marketEventStudy / construct_factors / factor_attribution。");
  }

  function formatRegTable(args,ctx){
    void ctx;
    const raw=args&&typeof args==="object"?args:{};
    const rawModels=Array.isArray(raw.models)?raw.models:(Array.isArray(raw.models?.models)?raw.models.models:[]);
    const models=[];
    for(const item of rawModels){
      if(item&&typeof item==="object"&&Array.isArray(item.models)&&!Array.isArray(item.terms)&&item.coefficient==null){
        models.push(...item.models);
      }else if(item&&typeof item==="object"){
        models.push(item);
      }
    }
    return FinAnalytics.formatRegTable({...raw,models});
  }

  globalThis.FinEmpirical=Object.freeze({library,root,panel,fit,estimate,describe,timeseries,robustness,assetPricing,formatRegTable});
})();
