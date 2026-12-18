import { Link } from "@tanstack/react-router";
import {
  GripVertical,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Board } from "../app/Board";
import { dropIndex } from "../app/dragOrder";
import { IconButton } from "../app/IconButton";
import { getDb, useRoutine } from "../app/RoutineProvider";
import { closeGame } from "../games/gameViews";
import { dayKey } from "../routine/day";
import { isValidGameUrl, moveGameTo } from "../routine/routine";
import type { Game } from "../routine/types";
import { ExportDialog } from "../sharing/ExportDialog";
import { ImportDialog } from "../sharing/ImportDialog";
import type { Db } from "../storage/db";
import {
  addGame,
  removeGame,
  restoreGame,
  saveOrder,
  setShuffle,
  updateGame,
} from "../storage/gamesRepo";
import { strings } from "../strings";
import { UpdateSection } from "../update/UpdateSection";
import { GameSearch } from "./settings/GameSearch";
import { ThemeSetting } from "./settings/ThemeSetting";

// How long the undo line stays after a removal.
const UNDO_MS = 10_000;
// Long enough for a screen reader to notice the emptied live region.
const ANNOUNCE_GAP_MS = 100;

export function SettingsPage() {
  const { games, shuffle, refresh } = useRoutine();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);
  // The URL form stays behind a button: search is the usual way to add a game.
  const [advanced, setAdvanced] = useState(false);
  const advancedToggle = useRef<HTMLButtonElement>(null);
  const addNameInput = useRef<HTMLInputElement>(null);
  const [announcement, setAnnouncement] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editError, setEditError] = useState(false);
  const editNameInput = useRef<HTMLInputElement>(null);
  const editButtons = useRef(new Map<number, HTMLButtonElement>());
  const lastEdited = useRef<number | null>(null);

  const handles = useRef(new Map<number, HTMLButtonElement>());
  const rows = useRef(new Map<number, HTMLLIElement>());
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const dragMidpoints = useRef<number[]>([]);
  const refocus = useRef<number | null>(null);

  const [importing, setImporting] = useState(false);
  const importButton = useRef<HTMLButtonElement>(null);
  const [exporting, setExporting] = useState(false);
  const exportButton = useRef<HTMLButtonElement>(null);

  const [undo, setUndo] = useState<{ id: number; name: string } | null>(null);
  const undoFocus = useRef<number | null>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  // Set after a removal: the Undo button takes the focus the removed row held.
  const focusUndoButton = useRef(false);

  const [busy, setBusy] = useState(false);
  // The ref blocks a second click in the same tick, before `busy` re-renders.
  const inFlight = useRef(false);

  const write = async (change: (db: Db) => Promise<void>): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    // Any other write ends the undo window.
    setUndo(null);
    setBusy(true);
    try {
      await change(await getDb());
      await refresh();
      return true;
    } catch (err) {
      console.error(err);
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!undo || busy || !focusUndoButton.current) return;
    undoButton.current?.focus();
    focusUndoButton.current = false;
  }, [undo, busy]);

  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), UNDO_MS);
    return () => window.clearTimeout(timer);
  }, [undo]);

  useEffect(() => {
    if (advanced) addNameInput.current?.focus();
  }, [advanced]);

  useEffect(() => {
    if (editingId !== null) editNameInput.current?.focus();
    else if (lastEdited.current !== null)
      editButtons.current.get(lastEdited.current)?.focus();
  }, [editingId]);

  // After a keyboard move the list re-renders in the new order; give the focus
  // back to the handle of the game that moved.
  useEffect(() => {
    // Handles are disabled while a write runs; wait for it to finish.
    if (refocus.current === null || busy) return;
    handles.current.get(refocus.current)?.focus();
    refocus.current = null;
  });

  // The restored row exists only after the refresh; put the focus on its Edit button.
  useEffect(() => {
    if (undoFocus.current === null || busy) return;
    editButtons.current.get(undoFocus.current)?.focus();
    undoFocus.current = null;
  });

  const reorder = (from: number, to: number) => {
    // Only a write that is accepted may claim the focus restore.
    if (inFlight.current) return;
    refocus.current = games[from].id;
    write((db) => saveOrder(db, moveGameTo(games, from, to)));
  };

  const startDrag = (e: PointerEvent<HTMLButtonElement>, from: number) => {
    if (busy || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragMidpoints.current = games.map((g) => {
      const r = rows.current.get(g.id)?.getBoundingClientRect();
      return r ? r.top + r.height / 2 : 0;
    });
    setDrag({ from, to: from });
  };

  const moveDrag = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    const to = dropIndex(dragMidpoints.current, e.clientY, drag.from);
    if (to !== drag.to) setDrag({ from: drag.from, to });
  };

  const endDrag = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    const { from, to } = drag;
    setDrag(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    if (from !== to) {
      reorder(from, to);
    }
  };

  const onHandleKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : i;
    if (to === i) return;
    e.preventDefault();
    if (busy || to < 0 || to >= games.length) return;
    reorder(i, to);
  };

  const checkUrl = (value: string, setInvalid: (invalid: boolean) => void) => {
    const valid = isValidGameUrl(value);
    setInvalid(!valid);
    return valid;
  };

  const startEdit = (g: Game) => {
    setEditingId(g.id);
    setEditName(g.name);
    setEditUrl(g.url);
    setEditError(false);
  };

  const stopEdit = () => {
    lastEdited.current = editingId;
    setEditingId(null);
  };

  const onSave = (e: FormEvent, g: Game) => {
    e.preventDefault();
    if (!editName.trim() || !checkUrl(editUrl, setEditError)) return;
    const urlChanged = editUrl.trim() !== g.url;
    write(async (db) => {
      await updateGame(db, g.id, editName, editUrl);
      if (urlChanged) await closeGame(g.id).catch(console.error);
    }).then((ok) => {
      if (ok) stopEdit();
    });
  };

  const onRemove = (g: Game) => {
    write(async (db) => {
      await removeGame(db, g.id, dayKey(new Date()));
      await closeGame(g.id).catch(console.error);
    }).then((ok) => {
      if (ok) {
        focusUndoButton.current = true;
        setUndo({ id: g.id, name: g.name });
      }
    });
  };

  const onUndo = (restored: { id: number; name: string }) => {
    undoFocus.current = restored.id;
    write((db) => restoreGame(db, restored.id)).then((ok) => {
      if (ok) return;
      undoFocus.current = null;
      // `write` cleared the line; a failed restore must leave Undo available.
      setUndo(restored);
    });
  };

  // The one add path, shared by the search and the URL form.
  const addAndAnnounce = async (gameName: string, gameUrl: string) => {
    const ok = await write(async (db) => {
      await addGame(db, gameName, gameUrl, dayKey(new Date()));
    });
    if (ok) announce(strings.settings.search.added(gameName.trim()));
    return ok;
  };

  // A live region reads a change of text only: emptied first, the same
  // message twice in a row is read twice.
  const announce = (message: string) => {
    setAnnouncement("");
    window.setTimeout(() => setAnnouncement(message), ANNOUNCE_GAP_MS);
  };

  const openUrlForm = (typed: string) => {
    setName(typed);
    // The focus effect only fires on opening: an open form needs a direct focus.
    if (advanced) addNameInput.current?.focus();
    else setAdvanced(true);
  };

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!checkUrl(url, setError)) return;
    addAndAnnounce(name, url).then((ok) => {
      if (ok) {
        setName("");
        setUrl("");
        setAdvanced(false);
        advancedToggle.current?.focus();
      }
    });
  };

  return (
    <div className="settings-world">
      <Board pageClass="settings-page" settingsLink={false}>
        <main className="settings">
          <Link to="/" className="settings-back">
            {strings.settings.back}
          </Link>
          <div className="settings-head">
            <h2 className="settings-title">{strings.settings.title}</h2>
            <IconButton
              label={strings.share.import}
              icon={LogIn}
              ref={importButton}
              onClick={() => {
                // An import reorders the list: a stale Undo could restore into it.
                setUndo(null);
                setImporting(true);
              }}
            />
            <IconButton
              label={strings.share.export}
              icon={LogOut}
              ref={exportButton}
              disabled={games.length === 0}
              onClick={() => setExporting(true)}
            />
          </div>
          <div className="settings-scroll">
            <ul>
              {games.map((g, i) => (
                <li
                  key={g.id}
                  ref={(el) => {
                    if (el) rows.current.set(g.id, el);
                    else rows.current.delete(g.id);
                  }}
                  className={
                    drag && drag.from !== drag.to && drag.to === i
                      ? drag.to > drag.from
                        ? "drop-after"
                        : "drop-before"
                      : undefined
                  }
                >
                  {editingId === g.id ? (
                    <form
                      className="edit-form"
                      onSubmit={(e) => onSave(e, g)}
                      onKeyDown={(e) =>
                        e.key === "Escape" && !busy && stopEdit()
                      }
                      noValidate
                    >
                      <IconButton
                        label={strings.settings.reorder(g.name)}
                        icon={GripVertical}
                        className="drag-handle"
                        disabled
                      />
                      <span className="game-title">
                        <input
                          ref={editNameInput}
                          required
                          value={editName}
                          disabled={busy}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder={strings.settings.namePlaceholder}
                          aria-label={strings.settings.namePlaceholder}
                        />
                        <input
                          required
                          type="url"
                          value={editUrl}
                          disabled={busy}
                          onChange={(e) => setEditUrl(e.target.value)}
                          placeholder={strings.settings.urlPlaceholder}
                          aria-label={strings.settings.urlPlaceholder}
                          aria-invalid={editError}
                        />
                      </span>
                      <button type="submit" disabled={busy || !editName.trim()}>
                        {strings.settings.save}
                      </button>
                      <button type="button" disabled={busy} onClick={stopEdit}>
                        {strings.settings.cancel}
                      </button>
                      {editError && (
                        <p role="alert">{strings.settings.invalidUrl}</p>
                      )}
                    </form>
                  ) : (
                    <>
                      <IconButton
                        label={strings.settings.reorder(g.name)}
                        icon={GripVertical}
                        className="drag-handle"
                        ref={(el) => {
                          if (el) handles.current.set(g.id, el);
                          else handles.current.delete(g.id);
                        }}
                        disabled={busy}
                        onPointerDown={(e) => startDrag(e, i)}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={() => setDrag(null)}
                        onLostPointerCapture={() => setDrag(null)}
                        onKeyDown={(e) => onHandleKey(e, i)}
                      />
                      <span className="game-title">
                        <strong>{g.name}</strong>
                        <span>{g.url}</span>
                      </span>
                      <IconButton
                        label={strings.settings.editGame(g.name)}
                        icon={Pencil}
                        ref={(el) => {
                          if (el) editButtons.current.set(g.id, el);
                          else editButtons.current.delete(g.id);
                        }}
                        disabled={busy}
                        onClick={() => startEdit(g)}
                      />
                      <IconButton
                        label={strings.settings.remove(g.name)}
                        icon={Trash2}
                        className="remove"
                        disabled={busy}
                        onClick={() => onRemove(g)}
                      />
                    </>
                  )}
                </li>
              ))}
            </ul>

            <GameSearch
              games={games}
              busy={busy}
              onAdd={addAndAnnounce}
              onAddByUrl={openUrlForm}
            />
            <button
              type="button"
              ref={advancedToggle}
              className="ink-action add-by-url"
              aria-expanded={advanced}
              onClick={() => setAdvanced(!advanced)}
            >
              {strings.settings.search.addByUrl}
            </button>

            {advanced && (
              <form onSubmit={onAdd} noValidate>
                <input
                  ref={addNameInput}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={strings.settings.namePlaceholder}
                  aria-label={strings.settings.namePlaceholder}
                />
                <input
                  required
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={strings.settings.urlPlaceholder}
                  aria-label={strings.settings.urlPlaceholder}
                  aria-invalid={error}
                />
                <IconButton
                  label={strings.settings.add}
                  icon={Plus}
                  type="submit"
                  disabled={busy || !name.trim()}
                />
                {error && <p role="alert">{strings.settings.invalidUrl}</p>}
              </form>
            )}
            <p className="sr-only" role="status">
              {announcement}
            </p>

            <label className="shuffle">
              <input
                type="checkbox"
                checked={shuffle}
                disabled={busy}
                onChange={(e) =>
                  write((db) => setShuffle(db, e.target.checked))
                }
              />
              {strings.settings.shuffle}
            </label>

            <ThemeSetting />

            <UpdateSection />
          </div>

          <div className="undo-line" role="status">
            {undo && (
              <>
                <span>{strings.settings.removed(undo.name)}</span>
                <button
                  type="button"
                  ref={undoButton}
                  disabled={busy}
                  onClick={() => onUndo(undo)}
                >
                  {strings.settings.undo}
                </button>
              </>
            )}
          </div>

          {importing && (
            <ImportDialog
              games={games}
              onClose={() => {
                setImporting(false);
                importButton.current?.focus();
              }}
            />
          )}
          {exporting && (
            <ExportDialog
              games={games}
              onClose={() => {
                setExporting(false);
                exportButton.current?.focus();
              }}
            />
          )}
        </main>
      </Board>
    </div>
  );
}
