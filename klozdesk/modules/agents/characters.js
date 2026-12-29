// Personal presentation only: no characters or animations change agent permissions or records.
const AgentCharacters = (() => {
  const names = ['Arch','Briefcase','Cat','Circle','Cloud','Clover','Drop','Flame','Flower','Ghost','Heart','Hexagon','Oval','Pill','Scallop','Square','Star','Triangle'];
  const defaults = {intake:'cloud',extract:'scallop',followup:'star',outreach:'pill',sync:'briefcase'};
  const valid = value => names.some(name => name.toLowerCase() === value);
  const character = (preferences,agent) => valid(preferences?.[agent]) ? preferences[agent] : defaults[agent] || 'circle';
  const animation = status => ({reading:'reading',done:'done',review:'thinking',approval:'idle',attention:'idle',scheduled:'idle',paused:'sleeping',disconnected:'sleeping',error:'error'}[status] || 'idle');
  const storageKey = identity => 'kd-agent-characters:v1:' + identity;
  const read = identity => { try { const data = JSON.parse(localStorage.getItem(storageKey(identity)) || '{}'); return data && typeof data === 'object' && !Array.isArray(data) ? data : {}; } catch { return {}; } };
  const write = (identity,agent,value) => {
    if (!Object.hasOwn(defaults,agent) || !valid(value)) return false;
    try { localStorage.setItem(storageKey(identity),JSON.stringify({...read(identity),[agent]:value})); window.dispatchEvent(new CustomEvent('kd-character-change',{detail:identity})); return true; } catch { return false; }
  };
  return {names,defaults,valid,character,animation,storageKey,read,write};
})();