import { useEffect, useState } from 'react';
import { applyAction } from '../game/actions.js';
import { loadGame, saveGame } from '../storage.js';
import { useNotice } from '../useNotice.jsx';
import Table from '../components/Table.jsx';
import Setup from './Setup.jsx';
import Summary from './Summary.jsx';

export default function LocalGame({ onExit }) {
  const [game, setGame] = useState(loadGame);
  const [finished, setFinished] = useState(null);
  const [activeId, setActiveId] = useState('p1');
  const [toast, notify] = useNotice();

  useEffect(() => saveGame(game), [game]);

  const dispatch = (action) => {
    try {
      const next = applyAction(game, { actorId: activeId, isBanker: true }, action);
      setGame(next);
      notify(true, `✓ ${next.entries.at(-1).label}`);
      return true;
    } catch (e) {
      notify(false, e.message);
      return false;
    }
  };

  if (finished) return <Summary game={finished} onClose={onExit} />;

  if (!game) {
    return (
      <Setup
        onBack={onExit}
        onStart={(newGame) => {
          setGame(newGame);
          setActiveId('p1');
        }}
      />
    );
  }

  return (
    <>
      <Table
        game={game}
        selfId={activeId}
        onSelect={setActiveId}
        isBanker
        dispatch={dispatch}
        onFinish={() => {
          setFinished(game);
          setGame(null);
        }}
      />
      {toast}
    </>
  );
}
