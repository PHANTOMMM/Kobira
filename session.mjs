export function sessionChanged({key,oldValue,newValue}) {
  if(key===null || key==='kobira-session-ended') return true;
  if(key!=='kobira-verified-session') return false;
  try {
    const user=JSON.parse(newValue)?.user?.id;
    return !user || user!==JSON.parse(oldValue)?.user?.id;
  } catch { return true; }
}
