const freeze=value=>Object.freeze(value);
const POSITIVE_LIMITS=["cpuMillis","memoryMb","wallTimeMs","maxOutputBytes"];
export function evaluateWorkerSandboxPolicy(request={}){
 const reasons=[];
 if(request.ephemeral!==true) reasons.push("ephemeral_sandbox_required");
 if(request.isolated!==true) reasons.push("isolation_required");
 if(request.network!=="disabled") reasons.push("network_must_be_disabled");
 if(request.secrets!=="none") reasons.push("secrets_must_be_unavailable");
 if(request.productionAccess!==false) reasons.push("production_access_forbidden");
 if(request.repositoryWrite!==false) reasons.push("repository_write_not_allowed");
 for(const key of POSITIVE_LIMITS) if(!Number.isInteger(request[key]) || request[key]<=0) reasons.push("valid_"+key+"_required");
 if(Number.isInteger(request.cpuMillis) && request.cpuMillis>300000) reasons.push("cpu_limit_exceeded");
 if(Number.isInteger(request.memoryMb) && request.memoryMb>2048) reasons.push("memory_limit_exceeded");
 if(Number.isInteger(request.wallTimeMs) && request.wallTimeMs>900000) reasons.push("wall_time_limit_exceeded");
 if(Number.isInteger(request.maxOutputBytes) && request.maxOutputBytes>10485760) reasons.push("output_limit_exceeded");
 return freeze({allowed:reasons.length===0,reasons:freeze(reasons),executable:false,policyOnly:true,requiresRuntimeEnforcement:true});
}
export function getSandboxPolicyDefaults(){
 return freeze({ephemeral:true,isolated:true,network:"disabled",secrets:"none",productionAccess:false,repositoryWrite:false,cpuMillis:60000,memoryMb:512,wallTimeMs:300000,maxOutputBytes:1048576,executionEnabled:false});
}
