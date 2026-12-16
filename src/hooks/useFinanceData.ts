// Live data from the finance app's Firestore (expense-tracker-ed1c1).
//
// Schema, as the project's security rules enforce it (all under users/{uid}):
//   accounts/{id}:     name, type ('Current'|'Savings'|'Joint'|'Loan'),
//                      openingCents (int), currency ('EUR'), archived (bool),
//                      sortOrder? (int)
//   transactions/{id}: kind ('income'|'expense'|'transfer'), accountId,
//                      targetId (account id for transfers, else null),
//                      amountCents (int > 0), category, note, date (timestamp)
// Reads are allowed only for the owner, signed in with Google.
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  orderBy,
  query,
  type Timestamp,
} from "firebase/firestore";
import { onAuthStateChanged, type User } from "firebase/auth";
import { financeAuth, financeDb } from "../financeFirebase";
import { db } from "../firebase";

// Transactions hidden from the totals are stored in the dashboard's own
// Firestore (one doc per transaction id), never in the finance app's data.
const EXCLUDED_COLLECTION = "financeExcluded";

export const setTransactionExcluded = async (id: string, excluded: boolean) => {
  const ref = doc(db, EXCLUDED_COLLECTION, id);
  if (excluded) await setDoc(ref, { excludedAt: serverTimestamp() });
  else await deleteDoc(ref);
};

export type FinanceAccount = {
  id: string;
  name: string;
  type: "Current" | "Savings" | "Joint" | "Loan";
  openingCents: number;
  currency: "EUR";
  archived: boolean;
  sortOrder?: number;
};

export type FinanceTransaction = {
  id: string;
  kind: "income" | "expense" | "transfer";
  accountId: string;
  targetId: string | null;
  amountCents: number;
  category: string;
  note: string;
  date: Date;
};

export type FinanceSummary = {
  monthLabel: string;
  monthSpendCents: number;
  monthIncomeCents: number;
  monthExpenseCount: number;
  lastMonthSpendCents: number;
  netBalanceCents: number;
  activeAccountCount: number;
  topCategories: { category: string; cents: number }[];
};

export type FinanceData = {
  // True only while the finance project has a signed-in user and the
  // dashboard says it is signed in. Nothing financial renders otherwise.
  ready: boolean;
  // Signed in to the dashboard but not to the finance project: the UI
  // offers a "Connect finance" button instead of data.
  needsConnect: boolean;
  loading: boolean;
  error: string | null;
  accounts: FinanceAccount[];
  // Every transaction, newest first (balances use all of them).
  transactions: FinanceTransaction[];
  // Transactions minus the hidden ones: use these for spend/income totals.
  countedTransactions: FinanceTransaction[];
  excludedIds: ReadonlySet<string>;
  summary: FinanceSummary | null;
};

const EMPTY: FinanceData = {
  ready: false,
  needsConnect: false,
  loading: false,
  error: null,
  accounts: [],
  transactions: [],
  countedTransactions: [],
  excludedIds: new Set(),
  summary: null,
};

export const formatCents = (cents: number) =>
  new Intl.NumberFormat("en-MT", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );

// Balance per account: opening + income - expense - transfers out + transfers in.
export const computeBalances = (
  accounts: FinanceAccount[],
  transactions: FinanceTransaction[],
) => {
  const balances = new Map(accounts.map((a) => [a.id, a.openingCents]));
  const add = (id: string | null, cents: number) => {
    if (id && balances.has(id)) balances.set(id, balances.get(id)! + cents);
  };
  for (const t of transactions) {
    if (t.kind === "income") add(t.accountId, t.amountCents);
    else if (t.kind === "expense") add(t.accountId, -t.amountCents);
    else {
      add(t.accountId, -t.amountCents);
      add(t.targetId, t.amountCents);
    }
  }
  return balances;
};

const summarize = (
  accounts: FinanceAccount[],
  transactions: FinanceTransaction[],
  counted: FinanceTransaction[],
): FinanceSummary => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  let monthSpendCents = 0;
  let monthIncomeCents = 0;
  let monthExpenseCount = 0;
  let lastMonthSpendCents = 0;
  const byCategory = new Map<string, number>();

  const balances = computeBalances(accounts, transactions);

  for (const t of counted) {
    if (t.date >= monthStart) {
      if (t.kind === "expense") {
        monthSpendCents += t.amountCents;
        monthExpenseCount += 1;
        byCategory.set(
          t.category,
          (byCategory.get(t.category) ?? 0) + t.amountCents,
        );
      } else if (t.kind === "income") {
        monthIncomeCents += t.amountCents;
      }
    } else if (t.date >= lastMonthStart && t.kind === "expense") {
      lastMonthSpendCents += t.amountCents;
    }
  }

  const active = accounts.filter((a) => !a.archived);
  return {
    monthLabel: now.toLocaleDateString("en-GB", { month: "long" }),
    monthSpendCents,
    monthIncomeCents,
    monthExpenseCount,
    lastMonthSpendCents,
    netBalanceCents: active.reduce((s, a) => s + (balances.get(a.id) ?? 0), 0),
    activeAccountCount: active.length,
    topCategories: [...byCategory.entries()]
      .map(([category, cents]) => ({ category, cents }))
      .sort((a, b) => b.cents - a.cents)
      .slice(0, 3),
  };
};

// `enabled` is the dashboard's own signed-in state; the finance project's
// auth user is tracked here. Listeners run only while both are present and
// all data is dropped as soon as either goes away.
export const useFinanceData = (enabled: boolean): FinanceData => {
  const [financeUser, setFinanceUser] = useState<User | null>(
    () => financeAuth?.currentUser ?? null,
  );
  const [accounts, setAccounts] = useState<FinanceAccount[] | null>(null);
  const [transactions, setTransactions] = useState<FinanceTransaction[] | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [excludedIds, setExcludedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  useEffect(() => {
    if (!financeAuth) return;
    return onAuthStateChanged(financeAuth, setFinanceUser);
  }, []);

  const uid = enabled ? financeUser?.uid : undefined;

  // The cleanup below clears all data whenever uid changes or goes away
  // (logout), so a new subscription never starts from stale data.
  useEffect(() => {
    if (!uid || !financeDb) return;

    const onError = (err: Error) => {
      console.warn("Finance listener failed", err);
      setError(
        "code" in err && err.code === "permission-denied"
          ? "No access to finance data"
          : "Finance data unavailable",
      );
    };

    const unsubAccounts = onSnapshot(
      collection(financeDb, "users", uid, "accounts"),
      (snap) =>
        setAccounts(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as FinanceAccount),
        ),
      onError,
    );

    const unsubTransactions = onSnapshot(
      query(
        collection(financeDb, "users", uid, "transactions"),
        orderBy("date", "desc"),
      ),
      (snap) =>
        setTransactions(
          snap.docs.flatMap((d) => {
            const data = d.data();
            const date = (data.date as Timestamp | undefined)?.toDate?.();
            if (!date || typeof data.amountCents !== "number") return [];
            return [{ ...data, id: d.id, date } as FinanceTransaction];
          }),
        ),
      onError,
    );

    const unsubExcluded = onSnapshot(
      collection(db, EXCLUDED_COLLECTION),
      (snap) => setExcludedIds(new Set(snap.docs.map((d) => d.id))),
      (err) => console.warn("Excluded-transactions listener failed", err),
    );

    return () => {
      unsubAccounts();
      unsubTransactions();
      unsubExcluded();
      setExcludedIds(new Set());
      setAccounts(null);
      setTransactions(null);
      setError(null);
    };
  }, [uid]);

  return useMemo(() => {
    if (!uid)
      return enabled && financeAuth && !financeUser
        ? { ...EMPTY, needsConnect: true }
        : EMPTY;
    const loaded = accounts !== null && transactions !== null;
    const all = transactions ?? [];
    const counted = all.filter((t) => !excludedIds.has(t.id));
    return {
      ready: true,
      needsConnect: false,
      loading: !loaded && !error,
      error,
      accounts: accounts ?? [],
      transactions: all,
      countedTransactions: counted,
      excludedIds,
      summary: loaded ? summarize(accounts, all, counted) : null,
    };
  }, [uid, enabled, financeUser, accounts, transactions, excludedIds, error]);
};

// Home owns the single subscription; widgets read it from here.
export const FinanceContext = createContext<FinanceData>(EMPTY);
export const useFinance = () => useContext(FinanceContext);
