"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";
import type { Currency, Shop } from "@/lib/types";
import ShopBook from "./ShopBook";
import SetupShop from "./SetupShop";

type State =
  | { s: "loading" }
  | { s: "error" }
  | { s: "setup"; userId: string }
  | { s: "ready"; userId: string; shop: Shop };

const shopKey = (userId: string) => `income-shop:${userId}`;

export default function App() {
  const router = useRouter();
  const [state, setState] = useState<State>({ s: "loading" });

  const load = useCallback(async () => {
    const sb = supabase();
    // getSession reads the saved session on the phone: works without internet.
    const {
      data: { session },
    } = await sb.auth.getSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    const userId = session.user.id;

    let cached: Shop | null = null;
    try {
      const raw = localStorage.getItem(shopKey(userId));
      if (raw) cached = JSON.parse(raw) as Shop;
    } catch {}
    if (cached) setState({ s: "ready", userId, shop: cached });

    const { data, error } = await sb
      .from("shops")
      .select("id,owner_id,name,currency")
      .eq("owner_id", userId)
      .maybeSingle();

    if (error) {
      if (!cached) setState({ s: "error" });
      return;
    }
    if (!data) {
      localStorage.removeItem(shopKey(userId));
      setState({ s: "setup", userId });
      return;
    }
    const shop: Shop = { ...data, currency: data.currency as Currency };
    localStorage.setItem(shopKey(userId), JSON.stringify(shop));
    setState({ s: "ready", userId, shop });
  }, [router]);

  useEffect(() => {
    void load();
    const { data } = supabase().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") router.replace("/login");
    });
    return () => data.subscription.unsubscribe();
  }, [load, router]);

  const onShopChange = useCallback((shop: Shop) => {
    setState((st) => {
      if (st.s !== "ready") return st;
      localStorage.setItem(shopKey(st.userId), JSON.stringify(shop));
      return { ...st, shop };
    });
  }, []);

  if (state.s === "loading") {
    return (
      <main className="center-screen">
        <p className="big-muted">កំពុងបើក…</p>
      </main>
    );
  }
  if (state.s === "error") {
    return (
      <main className="center-screen">
        <p className="big-muted">មិនអាចភ្ជាប់បានទេ។ សូមពិនិត្យអ៊ីនធឺណិត។</p>
        <button className="btn btn-primary btn-wide" onClick={() => void load()}>
          ព្យាយាមម្តងទៀត
        </button>
      </main>
    );
  }
  if (state.s === "setup") {
    return <SetupShop userId={state.userId} onDone={() => void load()} />;
  }
  return <ShopBook key={state.shop.id} shop={state.shop} userId={state.userId} onShopChange={onShopChange} />;
}
