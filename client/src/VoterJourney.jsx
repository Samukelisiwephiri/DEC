import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Vote
} from 'lucide-react';
import './voter-journey.css';

const progressSteps = [
  ['Verify identity', 'Enter national ID'],
  ['Confirm registration', 'Check province'],
  ['Choose party', 'Select one party'],
  ['Submit vote', 'Receive confirmation']
];

export function VoterJourney({
  page,
  setPage,
  id,
  setId,
  voter,
  config,
  error,
  setError,
  busy,
  onVerify,
  selected,
  setSelected,
  voted,
  onCast,
  logout
}) {
  const [mapProvince, setMapProvince] = useState('');
  const [receipt, setReceipt] = useState(null);
  const provinces = config?.provinces || [];
  const registeredProvince = provinces.find(province => province.code === voter?.provinceCode);
  const activeMapProvince = provinces.find(province => province.code === mapProvince);
  const terminalProvince = provinces.find(province => province.code === voter?.terminalProvince);
  const provinceMatched = voter?.provinceCode === voter?.terminalProvince;
  const electionOpen = voter?.electionStatus === 'open';

  useEffect(() => {
    setMapProvince(voter?.provinceCode || '');
    setReceipt(null);
  }, [voter?.provinceCode]);

  async function submitBallot() {
    setError('');
    const result = await onCast();
    if (result) setReceipt(result);
  }

  if (page === 'voter-login') {
    return (
      <main className="auth-wrap voter-auth-wrap">
        <VoterProgress current={1}/>
        <div className="auth-aside">
          <div className="eyebrow">VOTER VERIFICATION</div>
          <h2>Every vote<br/>begins with <em>you.</em></h2>
          <p>Verify your registration before entering the secure voting terminal assigned to your province.</p>
          <div className="aside-note"><LockKeyhole/> Your ID is checked against the voter register and is never attached to your ballot.</div>
        </div>
        <form className="auth-card" onSubmit={onVerify}>
          <div className="card-icon"><Vote/></div>
          <h3>Voter portal</h3>
          <p>Enter your registered identification number.</p>
          <label htmlFor="national-id">National identification number</label>
          <input id="national-id" autoFocus value={id} onChange={event => setId(event.target.value)} placeholder="Enter your ID number" required/>
          <div className="hint"><ShieldCheck size={14}/> Your ID is securely checked against the voter register.</div>
          {error&&<div className="error" role="alert">{error}</div>}
          <button className="primary full" disabled={busy}>{busy?'Verifying…':'Verify registration'} <ArrowRight size={16}/></button>
          <button type="button" className="text-button" onClick={()=>setPage('home')}>Back to home</button>
        </form>
      </main>
    );
  }

  if (page === 'voter-verify') {
    return (
      <main className="terminal voter-journey">
        <VoterProgress current={2}/>
        <div className="journey-heading">
          <div>
            <div className="eyebrow">REGISTRATION CHECK</div>
            <h2>Confirm your province</h2>
            <p>Your registration is verified. Check that this terminal serves your registered province.</p>
          </div>
          <span className="status-pill"><CheckCircle2 size={14}/> REGISTRATION VERIFIED</span>
        </div>

        <div className="verify-layout">
          <section className="panel interactive-map-panel">
            <div className="panel-head">
              <div><h3>Democracy Land provinces</h3><p>Select a region to view its name and motto.</p></div>
            </div>
            <div className="interactive-map">
              <img src="/democracy-land-map.png" alt="Illustrated map of Democracy Land and its four provinces"/>
              {provinces.map(province => {
                const isRegistered = province.code === voter?.provinceCode;
                const isTerminal = province.code === voter?.terminalProvince;
                return (
                  <button
                    key={province.code}
                    type="button"
                    className={`map-province map-${province.code.toLowerCase()} ${isRegistered?'is-registered':''} ${isTerminal?'is-terminal':''} ${mapProvince===province.code?'is-selected':''}`}
                    aria-label={`Show ${province.name}${isRegistered?', your registered province':''}${isTerminal?', terminal province':''}`}
                    aria-pressed={mapProvince===province.code}
                    onClick={()=>setMapProvince(province.code)}
                  >
                    {province.code}
                  </button>
                );
              })}
            </div>
            <div className="map-legend">
              <span><i className="legend-registered"/> Registered province</span>
              <span><i className="legend-terminal"/> Terminal region</span>
            </div>
            <div className="selected-map-province" aria-live="polite">
              <MapPin size={18}/>
              <div>
                <b>{activeMapProvince?.name || 'Select a province'}</b>
                <span>{activeMapProvince?.epithet || 'Choose one of the four regions on the map.'}</span>
              </div>
            </div>
          </section>

          <aside className="verification-aside">
            <section className="panel registration-card">
              <div className="eyebrow">YOUR REGISTRATION</div>
              <h3>{registeredProvince?.name || voter?.province}</h3>
              <p>{registeredProvince?.epithet}</p>
              <span className="verified-label"><CheckCircle2 size={15}/> Eligible voter · registration confirmed</span>
            </section>

            {!provinceMatched&&<div className="province-warning" role="alert">
              <AlertTriangle size={19}/>
              <div><b>Wrong province terminal</b><span>This terminal serves {terminalProvince?.name || voter?.terminalProvince}. You are registered in {registeredProvince?.name || voter?.province} and can only vote at a matching terminal.</span></div>
            </div>}
            {voted&&<div className="province-warning already-voted" role="status">
              <CheckCircle2 size={19}/>
              <div><b>Ballot already recorded</b><span>Our participation check shows that you have already voted in this election. A second ballot is not allowed.</span></div>
            </div>}
            {!electionOpen&&<div className="province-warning" role="status">
              <AlertTriangle size={19}/>
              <div><b>No open election</b><span>{voter?.electionStatus==='no_election'?'There is no election available at this time.':'The current election is not open for voting.'}</span></div>
            </div>}

            <section className="panel integrity-panel">
              <div className="panel-head"><div><h3>Election integrity</h3><p>Checks reported from your verified session.</p></div></div>
              <IntegrityItem state="verified" title="Registration verified" detail="The voter service accepted your ID."/>
              <IntegrityItem state={provinceMatched?'verified':'blocked'} title="Province matched" detail={provinceMatched?'Your registration matches this terminal.':'Voting is blocked until the terminal province matches.'}/>
              <IntegrityItem state={voted?'verified':electionOpen?'verified':'blocked'} title="One-vote rule" detail={voted?'A previous ballot is recorded; another is blocked.':electionOpen?'No prior ballot found; duplicate submissions are prevented by the service.':'Voting is unavailable while the election is closed.'}/>
              <IntegrityItem state="pending" title="Ballot encryption" detail="Applied by the voting service when you submit."/>
            </section>

            {error&&<div className="error" role="alert">{error}</div>}
            <button className="primary full" disabled={!provinceMatched||!electionOpen||voted} onClick={()=>{setError('');setPage('terminal');}}>
              Continue to ballot <ArrowRight size={16}/>
            </button>
            <button className="text-button" onClick={logout}>End voter session</button>
          </aside>
        </div>
      </main>
    );
  }

  if (page === 'terminal') {
    return (
      <main className="terminal voter-journey">
        <VoterProgress current={3}/>
        <div className="journey-heading">
          <div><div className="eyebrow">OFFICIAL VOTING TERMINAL</div><h2>Choose your party</h2><p>Select one party. Your choice is encrypted before it is stored.</p></div>
          <span className="status-pill"><CheckCircle2 size={14}/> PROVINCE CONFIRMED</span>
        </div>
        <div className="province-banner">
          <MapPin/>
          <div><small>YOUR REGISTERED PROVINCE</small><b>{registeredProvince?.name || voter?.province}</b></div>
          <div className="terminal-region"><small>TERMINAL REGION</small><b>{terminalProvince?.name || voter?.terminalProvince}</b></div>
        </div>
        <div className="section-label">SELECT YOUR PARTY <span>ONE SELECTION ONLY</span></div>
        <div className="party-grid">{(config?.parties||[]).map(p=><button type="button" key={p.code} className={`party-card ${selected===p.code?'chosen':''}`} onClick={()=>setSelected(p.code)} style={{'--party':p.color}} aria-pressed={selected===p.code}><img className="party-logo party-symbol" src={`/parties/${p.code.toLowerCase()}.png`} alt=""/><b>{p.name}</b><span className="party-select">{selected===p.code?'Selected':'Select party'}</span>{selected===p.code&&<CheckCircle2 className="check" size={20}/>}</button>)}</div>
        {error&&<div className="error wide" role="alert">{error}</div>}
        <div className="vote-footer">
          <button className="secondary" onClick={()=>setPage('voter-verify')}><ChevronLeft size={16}/> Back to province check</button>
          <button className="primary" disabled={!selected} onClick={()=>{setError('');setPage('ballot-review');}}>Review ballot <ArrowRight size={16}/></button>
        </div>
      </main>
    );
  }

  if (page === 'ballot-review') {
    const selectedParty = config?.parties.find(party => party.code === selected);
    return (
      <main className="terminal voter-journey">
        <VoterProgress current={4}/>
        {receipt ? (
          <section className="confirmation-card" role="status">
            <span className="confirmation-icon"><CheckCircle2 size={36}/></span>
            <div className="eyebrow">BALLOT RECORDED</div>
            <h2>Your vote has been accepted.</h2>
            <p>Your encrypted ballot was recorded. This receipt does not display your party selection or national ID.</p>
            <div className="receipt-details">
              <div><small>CONFIRMATION REFERENCE</small><b>{receipt.reference}</b></div>
              <div><small>DATE AND TIME</small><b>{new Date(receipt.recordedAt).toLocaleString()}</b></div>
              <div><small>REGISTERED PROVINCE</small><b>{receipt.province?.name || registeredProvince?.name || voter?.province}</b></div>
            </div>
            <div className="receipt-integrity"><ShieldCheck size={17}/> Encryption and recording were confirmed by the voting service.</div>
            <button className="secondary" onClick={logout}>Finish session</button>
          </section>
        ) : (
          <>
            <div className="journey-heading">
              <div><div className="eyebrow">FINAL REVIEW</div><h2>Review your ballot</h2><p>Check your selection before submitting it to the election service.</p></div>
              <span className="status-pill"><LockKeyhole size={14}/> PRIVATE BALLOT</span>
            </div>
            <section className="ballot-review-card">
              <div className="review-party">
                <span className="eyebrow">YOUR SELECTION</span>
                <div className="review-party-identity">
                  {selectedParty&&<img src={`/parties/${selectedParty.code.toLowerCase()}.png`} alt=""/>}
                  <b>{selectedParty?.name || 'No party selected'}</b>
                </div>
              </div>
              <div className="review-province"><small>REGISTERED PROVINCE</small><b>{registeredProvince?.name || voter?.province}</b></div>
              <div className="review-warning"><AlertTriangle size={18}/><span><b>This vote can only be submitted once.</b> After confirmation, you cannot change or withdraw your ballot.</span></div>
              {error&&<div className="error" role="alert">{error}</div>}
              <div className="vote-footer">
                <button className="secondary" onClick={()=>{setError('');setPage('terminal');}}><ChevronLeft size={16}/> Change selection</button>
                <button className="primary" disabled={!selected||busy} onClick={submitBallot}>{busy?'Submitting securely…':'Confirm and submit vote'} <ArrowRight size={16}/></button>
              </div>
            </section>
          </>
        )}
      </main>
    );
  }

  return null;
}

function VoterProgress({current}) {
  return (
    <nav className="voter-progress" aria-label="Voting progress">
      {progressSteps.map(([title, detail], index) => {
        const number = index + 1;
        const state = number < current ? 'complete' : number === current ? 'active' : 'upcoming';
        return (
          <div className={`progress-step ${state}`} key={title} aria-current={number===current?'step':undefined}>
            <span className="progress-number">{number < current ? <CheckCircle2 size={15}/> : number}</span>
            <span className="progress-copy"><b>{title}</b><small>{detail}</small></span>
          </div>
        );
      })}
    </nav>
  );
}

function IntegrityItem({state,title,detail}) {
  const Icon = state === 'verified' ? CheckCircle2 : state === 'blocked' ? AlertTriangle : LockKeyhole;
  return (
    <div className={`integrity-item ${state}`}>
      <Icon size={16}/>
      <span><b>{title}</b><small>{detail}</small></span>
      <em>{state === 'verified' ? 'VERIFIED' : state === 'blocked' ? 'BLOCKED' : 'ON SUBMIT'}</em>
    </div>
  );
}
