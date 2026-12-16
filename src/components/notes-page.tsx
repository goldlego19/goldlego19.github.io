// Notes with rich text (Tiptap), stored per user in the dashboard's Firestore:
//   users/{uid}/notes/{id}  { title, content, preview, createdAt, updatedAt }
// `content` is the editor's JSON as a string (Firestore rejects some of
// Tiptap's nested shapes); `preview` is plain text for the list.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  NotebookPen,
  Plus,
  ArrowLeft,
  Trash2,
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Code2,
  Link as LinkIcon,
  Undo2,
  Redo2,
  Loader2,
  Check,
  Search,
} from "lucide-react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  type Timestamp,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "../firebase";
import { type AccentColor } from "../theme";

type Note = {
  id: string;
  title: string;
  content: string;
  preview: string;
  updatedAt: Date | null;
};

const theme: Record<AccentColor, { text: string; bg: string; active: string }> =
  {
    blue: {
      text: "text-blue-400",
      bg: "bg-blue-500/10",
      active: "bg-blue-500/25 text-blue-100",
    },
    green: {
      text: "text-emerald-400",
      bg: "bg-emerald-500/10",
      active: "bg-emerald-500/25 text-emerald-100",
    },
    purple: {
      text: "text-violet-400",
      bg: "bg-violet-500/10",
      active: "bg-violet-500/25 text-violet-100",
    },
    orange: {
      text: "text-amber-400",
      bg: "bg-amber-500/10",
      active: "bg-amber-500/25 text-amber-100",
    },
    pink: {
      text: "text-rose-400",
      bg: "bg-rose-500/10",
      active: "bg-rose-500/25 text-rose-100",
    },
    red: {
      text: "text-red-400",
      bg: "bg-red-500/10",
      active: "bg-red-500/25 text-red-100",
    },
  };

const EMPTY_DOC = JSON.stringify({
  type: "doc",
  content: [{ type: "paragraph" }],
});
const SAVE_DELAY_MS = 600;

const parseContent = (raw: string) => {
  try {
    return JSON.parse(raw);
  } catch {
    return JSON.parse(EMPTY_DOC);
  }
};

const formatUpdated = (d: Date | null) => {
  if (!d) return "Just now";
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const ToolButton = ({
  onClick,
  active,
  disabled,
  title,
  activeClass,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  activeClass: string;
  children: ReactNode;
}) => (
  <button
    type="button"
    // Keep the editor's selection when clicking toolbar buttons.
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    disabled={disabled}
    title={title}
    className={`rounded-md p-1.5 transition-colors disabled:opacity-30 ${
      active ? activeClass : "text-gray-400 hover:bg-white/10 hover:text-white"
    }`}
  >
    {children}
  </button>
);

// --- Editor for one note. Keyed by note id, so it loads content once and
// never resets the cursor when its own saves echo back from Firestore. ---
const NoteEditor = ({
  uid,
  note,
  accentColor,
  onBack,
}: {
  uid: string;
  note: Note;
  accentColor: AccentColor;
  onBack: () => void;
}) => {
  const t = theme[accentColor];
  const [title, setTitle] = useState(note.title);
  const [status, setStatus] = useState<"saved" | "saving" | "error">("saved");
  const pending = useRef<Partial<Pick<Note, "title" | "content" | "preview">>>(
    {},
  );
  const timer = useRef<number | undefined>(undefined);

  const flush = async () => {
    window.clearTimeout(timer.current);
    const patch = pending.current;
    pending.current = {};
    if (Object.keys(patch).length === 0) return;
    setStatus("saving");
    try {
      await updateDoc(doc(db, "users", uid, "notes", note.id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      setStatus("saved");
    } catch (err) {
      console.warn("Saving note failed", err);
      setStatus("error");
    }
  };

  const queue = (patch: typeof pending.current) => {
    pending.current = { ...pending.current, ...patch };
    setStatus("saving");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: true, autolink: true },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: "Start writing…" }),
    ],
    content: parseContent(note.content),
    editorProps: { attributes: { class: "notes-editor" } },
    onUpdate: ({ editor }) =>
      queue({
        content: JSON.stringify(editor.getJSON()),
        preview: editor.getText({ blockSeparator: " " }).trim().slice(0, 140),
      }),
  });

  // Save anything still pending when leaving the note.
  useEffect(() => () => void flush(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      underline: e?.isActive("underline") ?? false,
      strike: e?.isActive("strike") ?? false,
      h2: e?.isActive("heading", { level: 2 }) ?? false,
      h3: e?.isActive("heading", { level: 3 }) ?? false,
      bullet: e?.isActive("bulletList") ?? false,
      ordered: e?.isActive("orderedList") ?? false,
      task: e?.isActive("taskList") ?? false,
      quote: e?.isActive("blockquote") ?? false,
      code: e?.isActive("codeBlock") ?? false,
      link: e?.isActive("link") ?? false,
      canUndo: e?.can().undo() ?? false,
      canRedo: e?.can().redo() ?? false,
    }),
  });

  const remove = async () => {
    if (!confirm("Delete this note?")) return;
    window.clearTimeout(timer.current);
    pending.current = {};
    onBack();
    await deleteDoc(doc(db, "users", uid, "notes", note.id)).catch((err) =>
      console.warn("Deleting note failed", err),
    );
  };

  const setLink = () => {
    if (!editor) return;
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt(
      "Link URL (leave empty to remove)",
      previous ?? "https://",
    );
    if (url === null) return;
    const chain = editor.chain().focus().extendMarkRange("link");
    if (url.trim() === "") chain.unsetLink().run();
    else chain.setLink({ href: url.trim() }).run();
  };

  const run = (fn: (c: NonNullable<typeof editor>) => void) => () => {
    if (editor) fn(editor);
  };
  const tb = { activeClass: t.active };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex items-center gap-2">
        <button
          onClick={async () => {
            await flush();
            onBack();
          }}
          className="rounded-lg p-1.5 text-gray-400 hover:bg-white/10 hover:text-white lg:hidden"
          title="All notes"
        >
          <ArrowLeft size={16} />
        </button>
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            queue({ title: e.target.value.slice(0, 120) });
          }}
          placeholder="Untitled"
          className="min-w-0 flex-1 bg-transparent text-base font-semibold text-white placeholder:text-gray-500 focus:outline-none"
        />
        <span
          className="flex items-center gap-1 text-[10px] text-gray-500"
          title={
            status === "error" ? "Couldn't save. Check the console." : undefined
          }
        >
          {status === "saving" ? (
            <Loader2 size={11} className="animate-spin" />
          ) : status === "saved" ? (
            <Check size={11} />
          ) : (
            <span className="text-red-300">Not saved</span>
          )}
        </span>
        <button
          onClick={remove}
          className="rounded-lg p-1.5 text-gray-500 hover:bg-red-500/15 hover:text-red-300"
          title="Delete note"
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-0.5 rounded-xl border border-white/10 bg-black/20 p-1">
        <ToolButton
          {...tb}
          title="Bold (Ctrl+B)"
          active={state?.bold}
          onClick={run((e) => e.chain().focus().toggleBold().run())}
        >
          <Bold size={14} />
        </ToolButton>
        <ToolButton
          {...tb}
          title="Italic (Ctrl+I)"
          active={state?.italic}
          onClick={run((e) => e.chain().focus().toggleItalic().run())}
        >
          <Italic size={14} />
        </ToolButton>
        <ToolButton
          {...tb}
          title="Underline (Ctrl+U)"
          active={state?.underline}
          onClick={run((e) => e.chain().focus().toggleUnderline().run())}
        >
          <UnderlineIcon size={14} />
        </ToolButton>
        <ToolButton
          {...tb}
          title="Strikethrough"
          active={state?.strike}
          onClick={run((e) => e.chain().focus().toggleStrike().run())}
        >
          <Strikethrough size={14} />
        </ToolButton>
        <span className="mx-0.5 h-4 w-px bg-white/10" />
        <ToolButton
          {...tb}
          title="Heading"
          active={state?.h2}
          onClick={run((e) =>
            e.chain().focus().toggleHeading({ level: 2 }).run(),
          )}
        >
          <Heading2 size={14} />
        </ToolButton>
        <ToolButton
          {...tb}
          title="Subheading"
          active={state?.h3}
          onClick={run((e) =>
            e.chain().focus().toggleHeading({ level: 3 }).run(),
          )}
        >
          <Heading3 size={14} />
        </ToolButton>
        <span className="mx-0.5 h-4 w-px bg-white/10" />
        <ToolButton
          {...tb}
          title="Bullet list"
          active={state?.bullet}
          onClick={run((e) => e.chain().focus().toggleBulletList().run())}
        >
          <List size={14} />
        </ToolButton>
        <ToolButton
          {...tb}
          title="Numbered list"
          active={state?.ordered}
          onClick={run((e) => e.chain().focus().toggleOrderedList().run())}
        >
          <ListOrdered size={14} />
        </ToolButton>
        <ToolButton
          {...tb}
          title="Checklist"
          active={state?.task}
          onClick={run((e) => e.chain().focus().toggleTaskList().run())}
        >
          <ListChecks size={14} />
        </ToolButton>
        <span className="mx-0.5 h-4 w-px bg-white/10" />
        <ToolButton
          {...tb}
          title="Quote"
          active={state?.quote}
          onClick={run((e) => e.chain().focus().toggleBlockquote().run())}
        >
          <Quote size={14} />
        </ToolButton>
        <ToolButton
          {...tb}
          title="Code block"
          active={state?.code}
          onClick={run((e) => e.chain().focus().toggleCodeBlock().run())}
        >
          <Code2 size={14} />
        </ToolButton>
        <ToolButton {...tb} title="Link" active={state?.link} onClick={setLink}>
          <LinkIcon size={14} />
        </ToolButton>
        <span className="ml-auto flex">
          <ToolButton
            {...tb}
            title="Undo (Ctrl+Z)"
            disabled={!state?.canUndo}
            onClick={run((e) => e.chain().focus().undo().run())}
          >
            <Undo2 size={14} />
          </ToolButton>
          <ToolButton
            {...tb}
            title="Redo (Ctrl+Shift+Z)"
            disabled={!state?.canRedo}
            onClick={run((e) => e.chain().focus().redo().run())}
          >
            <Redo2 size={14} />
          </ToolButton>
        </span>
      </div>

      <div
        className="min-h-[300px] flex-1 cursor-text overflow-y-auto rounded-xl border border-white/5 bg-black/10 px-3 py-2 scrollbar-thin scrollbar-thumb-white/10"
        onClick={() => editor?.commands.focus()}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
};

// --- Notes page: list on the left, editor on the right (one at a time on
// small screens). Only rendered while signed in. ---
export const NotesPage = ({
  accentColor,
  user,
}: {
  accentColor: AccentColor;
  user: User;
}) => {
  const t = theme[accentColor];
  const uid = user.uid;
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(
      query(
        collection(db, "users", uid, "notes"),
        orderBy("updatedAt", "desc"),
      ),
      (snap) =>
        setNotes(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title ?? ""),
              content: String(data.content ?? EMPTY_DOC),
              preview: String(data.preview ?? ""),
              updatedAt: (data.updatedAt as Timestamp | null)?.toDate() ?? null,
            };
          }),
        ),
      (err) => {
        console.warn("Notes listener failed", err);
        setError("Couldn't load notes.");
      },
    );
    return () => {
      unsub();
      setNotes(null);
      setOpenId(null);
      setError("");
    };
  }, [uid]);

  const createNote = async () => {
    setError("");
    try {
      const ref = await addDoc(collection(db, "users", uid, "notes"), {
        title: "",
        content: EMPTY_DOC,
        preview: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSearch("");
      setOpenId(ref.id);
    } catch (err) {
      console.warn("Creating note failed", err);
      setError("Couldn't create a note.");
    }
  };

  const openNote = notes?.find((n) => n.id === openId) ?? null;
  const needle = search.trim().toLowerCase();
  const shown = (notes ?? []).filter(
    (n) =>
      !needle ||
      n.title.toLowerCase().includes(needle) ||
      n.preview.toLowerCase().includes(needle),
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto flex h-full w-full max-w-6xl flex-col gap-4 pb-6"
    >
      <header className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-white drop-shadow-xl">
            Notes
          </h1>
          <p className="mt-1 text-sm text-gray-300">
            {notes
              ? `${notes.length} note${notes.length === 1 ? "" : "s"}`
              : "Loading…"}
          </p>
        </div>
        <button
          onClick={createNote}
          className="flex items-center gap-2 rounded-xl bg-white/90 px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-white"
        >
          <Plus size={16} /> New note
        </button>
      </header>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* List: hidden on small screens while a note is open */}
        <section
          className={`glass-panel min-h-0 flex-col p-4 ${openNote ? "hidden lg:flex" : "flex"}`}
        >
          <label className="relative mb-3 block">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes…"
              className="w-full rounded-lg border border-white/10 bg-black/20 py-1.5 pl-8 pr-2 text-xs text-white placeholder:text-gray-500 focus:border-white/25 focus:outline-none"
            />
          </label>
          {error && <p className="mb-2 text-xs text-red-300">{error}</p>}
          <div className="min-h-0 flex-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-white/10">
            {notes === null && !error ? (
              <div className="flex justify-center py-10 text-gray-500">
                <Loader2 size={18} className="animate-spin" />
              </div>
            ) : shown.length === 0 ? (
              <p className="py-10 text-center text-sm italic text-gray-500">
                {needle ? "No notes match." : "No notes yet."}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {shown.map((n) => (
                  <li key={n.id}>
                    <button
                      onClick={() => setOpenId(n.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        n.id === openId
                          ? `border-white/20 ${t.bg}`
                          : "border-white/5 bg-white/5 hover:bg-white/10"
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="truncate text-sm font-medium text-white">
                          {n.title || "Untitled"}
                        </p>
                        <span className="shrink-0 text-[10px] text-gray-500">
                          {formatUpdated(n.updatedAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-gray-400">
                        {n.preview || "Empty note"}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Editor */}
        <section
          className={`glass-panel min-h-[420px] flex-col p-4 lg:p-5 ${openNote ? "flex" : "hidden lg:flex"}`}
        >
          {openNote ? (
            <NoteEditor
              key={openNote.id}
              uid={uid}
              note={openNote}
              accentColor={accentColor}
              onBack={() => setOpenId(null)}
            />
          ) : (
            <div className="m-auto flex flex-col items-center gap-3 text-center text-sm text-gray-500">
              <NotebookPen size={28} className={t.text} />
              <p>Pick a note on the left, or start a new one.</p>
            </div>
          )}
        </section>
      </div>
    </motion.div>
  );
};
