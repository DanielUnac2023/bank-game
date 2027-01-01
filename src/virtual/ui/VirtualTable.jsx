import { useEffect, useRef, useState } from 'react';
import Sheet from '../../components/Sheet.jsx';
import { PROPERTIES } from '../board.js';
import { netWorth, phaseOf, playerOf, supply } from '../rules.js';
import { loadMotion, loadView, saveMotion, saveView } from '../../storage.js';
import { useBoardAnimation } from './useBoardAnimation.js';
import Board, { colorOfPlayer, Dice, PAGE_SIZE, PAGES } from './Board.jsx';
import ActionPanel from './ActionPanel.jsx';
import { CardModal, SquareModal, TurnModal } from './Modals.jsx';
import Trade, { PropTag } from './Trade.jsx';
import Ranking from './Ranking.jsx';
import './virtual.css';

function Holdings({ game, selfId, onSquare }) {
  const order = [...game.players].sort((a, b) => (b.id === selfId) - (a.id === selfId));
  return (
    <main className="page">
      <h1>Propiedades</h1>
      <p className="reason">
        En el banco quedan {supply(game).houses} casas y {supply(game).hotels} hoteles.
      </p>
      {order.map((p) => {
        const owned = PROPERTIES.filter((s) => game.props[s.id].owner === p.id);
        return (
          <section className="card" key={p.id}>
            <div className="row">
              <h2>
                {p.token} {p.name} {p.id === selfId && '(tú)'}
              </h2>
              <b>${p.money}</b>
            </div>
            <small className="reason">
              Patrimonio ${netWorth(game, p.id)}
              {p.passes > 0 && ` · ${p.passes} salvoconducto`}
              {p.out && ' · en quiebra'}
            </small>
            {owned.map((s) => {
              const { houses, mortgaged } = game.props[s.id];
              return (
                <button className="wide holding" key={s.id} onClick={() => onSquare(s.id)}>
                  <span>
                    <PropTag id={s.id} />
                  </span>
                  <span>{mortgaged ? 'hipotecada' : houses === 5 ? '🏨' : '🏠'.repeat(houses)}</span>
                </button>
              );
            })}
          </section>
        );
      })}
    </main>
  );
}

function HostPanel({ game, players, dispatch, onFinish, extra }) {
  const [confirm, setConfirm] = useState(null);
  const absent = game.players.filter((p, i) => i > 0 && !p.out && !players[i]?.connected);
  return (
    <main className="page">
      <h1>Anfitrión</h1>
      {extra}
      <section className="card">
        <h2>Jugadores sin conexión</h2>
        {!absent.length && <p>Todos están conectados.</p>}
        {absent.map((p) => (
          <div className="row" key={p.id}>
            <span>{p.name}</span>
            <button className="danger" onClick={() => setConfirm(p.id)}>
              Retirar de la partida
            </button>
          </div>
        ))}
      </section>
      <button className="danger" onClick={() => setConfirm('end')}>
        Terminar partida
      </button>
      {confirm && (
        <Sheet
          title={confirm === 'end' ? '¿Terminar la partida?' : `¿Retirar a ${playerOf(game, confirm).name}?`}
          onClose={() => setConfirm(null)}
        >
          <p>
            {confirm === 'end'
              ? 'Se mostrará el resumen y se borrarán todos los datos.'
              : 'Sus propiedades quedan libres (o para quien le debía). No se puede deshacer.'}
          </p>
          <button
            className="primary danger"
            onClick={() => {
              setConfirm(null);
              if (confirm === 'end') onFinish();
              else dispatch({ type: 'retire', playerId: confirm });
            }}
          >
            Confirmar
          </button>
        </Sheet>
      )}
    </main>
  );
}

const PHONE = matchMedia('(max-width: 700px)');

function usePhone() {
  const [phone, setPhone] = useState(PHONE.matches);
  useEffect(() => {
    const change = () => setPhone(PHONE.matches);
    PHONE.addEventListener('change', change);
    return () => PHONE.removeEventListener('change', change);
  }, []);
  return phone;
}

// Avisa, fuera del tablero, lo que van haciendo los demás.
function useActivity(events, selfId, watching) {
  const [notice, setNotice] = useState(null);
  const seen = useRef(events.at(-1)?.seq ?? 0);
  useEffect(() => {
    const fresh = events.filter((e) => e.seq > seen.current);
    if (!fresh.length) return;
    seen.current = fresh.at(-1).seq;
    const other = fresh.filter((e) => e.playerId !== selfId && e.from !== selfId).at(-1);
    if (other) setNotice({ seq: other.seq, text: other.type === 'card' ? `${other.title}: ${other.text}` : other.text });
  }, [events, selfId]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  return watching ? null : notice;
}

export default function VirtualTable({ game: live, players, selfId, isHost, dispatch, onFinish, extra }) {
  const [tab, setTab] = useState('board');
  const [square, setSquare] = useState(null);
  const animation = useBoardAnimation(live);
  const game = animation.display; // lo que ya se contó en pantalla
  const activity = useActivity(game.events, selfId, tab === 'board');

  // Aviso de turno, una vez por cada vez que me toca lanzar.
  const turnKey = `${game.events.filter((e) => e.type === 'turn').at(-1)?.seq ?? 0}-${game.doubles}`;
  const [dismissed, setDismissed] = useState(null);
  const myRoll = !animation.busy && game.players[game.turn].id === selfId && phaseOf(game) === 'roll';
  const askToRoll = myRoll && dismissed !== turnKey && square === null;
  const rollNow = () => {
    setDismissed(turnKey);
    setTab('board');
    dispatch({ type: 'roll' });
  };
  const phone = usePhone();
  const [phoneView, setPhoneView] = useState(loadView);
  const view = phone ? phoneView : 'ring';

  // Por tramos: la vista sigue a la ficha de quien juega, salvo que se esté
  // mirando otro tramo a mano. Cualquier movimiento vuelve a seguirla.
  const followed = animation.shown[game.players[game.turn].id];
  const [browsing, setBrowsing] = useState(null);
  useEffect(() => setBrowsing(null), [followed]);
  const followedPage = Math.floor(followed / PAGE_SIZE);
  const page = browsing ?? followedPage;
  const turnPage = (step) => setBrowsing((page + step + PAGES) % PAGES);

  const [motion, setMotion] = useState(loadMotion);
  const motionButton = (
    <button
      className="motion"
      aria-pressed={motion}
      onClick={() => {
        setMotion(!motion);
        saveMotion(!motion);
      }}
    >
      ✨ Animaciones: {motion ? 'sí' : 'no'}
    </button>
  );

  const chooseView = (next) => {
    setPhoneView(next);
    saveView(next);
  };
  const offers = game.trades.filter((t) => t.to === selfId).length;
  const last = game.events.filter((e) => e.type !== 'money' && e.type !== 'card').at(-1);
  const lastMoney = game.events.filter((e) => e.type === 'money').at(-1);

  const news = animation.busy ? (
    <p className="news live">{animation.caption}</p>
  ) : (
    <>
      <p className="news">{last?.text ?? 'Empieza la partida.'}</p>
      {lastMoney && <p className="news muted">{lastMoney.text}</p>}
    </>
  );

  const tabs = [
    ['board', '🎲', 'Tablero'],
    ['holdings', '🏘️', 'Propiedades'],
    ['trade', '🤝', offers ? `Negociar (${offers})` : 'Negociar'],
    ['log', '📜', 'Historial'],
    ...(isHost ? [['host', '👑', 'Anfitrión']] : []),
  ];

  return (
    <div className={motion ? 'app virtual' : 'app virtual still'}>
      {tab === 'board' && (
        <div className={phone ? 'stage phone' : 'stage'}>
          <header className="players">
            {game.players.map((p) => (
              <div
                key={p.id}
                className={game.players[game.turn].id === p.id ? 'chip turn' : p.out ? 'chip out' : 'chip'}
                style={{ borderColor: colorOfPlayer(game, p.id) }}
              >
                <span>
                  {p.token} {p.name}
                  {p.id === selfId && ' (tú)'}
                </span>
                <strong>${p.money}</strong>
                {animation.floats
                  .filter((f) => f.playerId === p.id)
                  .map((f) => (
                    <em key={f.key} className={f.delta > 0 ? 'float gain' : 'float loss'}>
                      {f.delta > 0 ? '+' : '−'}${Math.abs(f.delta)}
                    </em>
                  ))}
              </div>
            ))}
          </header>
          {phone && (
            <div className="views" role="group" aria-label="Vista del tablero">
              {[
                ['snake', 'Tablero completo'],
                ['paged', 'Por tramos'],
              ].map(([id, label]) => (
                <button key={id} className={view === id ? 'active' : ''} aria-pressed={view === id} onClick={() => chooseView(id)}>
                  {label}
                </button>
              ))}
              {motionButton}
            </div>
          )}
          <Board
            key={view === 'paged' ? page : view}
            game={game}
            view={view}
            page={page}
            shown={animation.shown}
            rolling={animation.rolling}
            onSquare={setSquare}
          >
            {news}
          </Board>
          {view === 'paged' && (
            <div className="pager">
              <button aria-label="Casillas anteriores" onClick={() => turnPage(-1)}>
                ◀
              </button>
              <div>
                <strong>
                  Casillas {page * PAGE_SIZE + 1} a {(page + 1) * PAGE_SIZE}
                </strong>
                <span className="who">
                  {game.players
                    .filter((p) => !p.out)
                    .map((p) => {
                      const at = Math.floor(animation.shown[p.id] / PAGE_SIZE);
                      return (
                        <button key={p.id} className={at === page ? 'here' : ''} aria-label={`Ver a ${p.name}`} onClick={() => setBrowsing(at)}>
                          {p.token}
                        </button>
                      );
                    })}
                </span>
              </div>
              <button aria-label="Casillas siguientes" onClick={() => turnPage(1)}>
                ▶
              </button>
            </div>
          )}
          <div className="dock">
            {phone && (
              <div className="hud">
                <Dice game={game} rolling={animation.rolling} />
                <div>{news}</div>
              </div>
            )}
            <ActionPanel game={game} selfId={selfId} dispatch={dispatch} busy={animation.busy} caption={animation.caption} />
            {offers > 0 && (
              <button className="wide notice" onClick={() => setTab('trade')}>
                🤝 Tienes {offers === 1 ? 'una oferta' : `${offers} ofertas`}
              </button>
            )}
            {!phone && motionButton}
          </div>
        </div>
      )}
      {tab === 'holdings' && <Holdings game={game} selfId={selfId} onSquare={setSquare} />}
      {tab === 'trade' && <Trade game={game} selfId={selfId} dispatch={dispatch} />}
      {tab === 'log' && (
        <main className="page">
          <h1>Historial</h1>
          <ul className="history">
            {[...game.events].reverse().map((e) => (
              <li className="card" key={e.seq}>
                {e.type === 'card' ? `${e.title}: ${e.text}` : e.text}
              </li>
            ))}
          </ul>
        </main>
      )}
      {tab === 'host' && (
        <HostPanel
          game={game}
          players={players}
          dispatch={dispatch}
          onFinish={onFinish}
          extra={extra}
        />
      )}

      {square !== null && (
        <SquareModal
          game={game}
          squareId={square}
          selfId={selfId}
          dispatch={dispatch}
          onClose={() => setSquare(null)}
        />
      )}

      {tab === 'board' && animation.card && (
        <CardModal game={game} card={animation.card} onClose={animation.dismissCard} />
      )}

      {askToRoll && (
        <TurnModal game={game} selfId={selfId} onRoll={rollNow} onClose={() => setDismissed(turnKey)} />
      )}

      {activity && (
        <button className="toast activity" key={activity.seq} onClick={() => setTab('board')}>
          {activity.text}
        </button>
      )}

      {game.winner && !animation.busy && (
        <div className="winner">
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 30 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: `${(i * 37) % 100}%`,
                  animationDelay: `${(i % 10) * 0.25}s`,
                  background: `hsl(${(i * 47) % 360} 85% 60%)`,
                }}
              />
            ))}
          </div>
          <h1>🏆 Ganó {playerOf(game, game.winner).name}</h1>
          <Ranking game={game} />
          {isHost ? (
            <button className="primary" onClick={onFinish}>
              Terminar partida
            </button>
          ) : (
            <p>Esperando que el anfitrión cierre la partida.</p>
          )}
        </div>
      )}

      <nav className="tabs">
        {tabs.map(([id, icon, label]) => (
          <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
            <span aria-hidden="true">{icon}</span>
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
