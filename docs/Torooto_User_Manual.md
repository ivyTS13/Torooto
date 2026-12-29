# Torooto User Manual

Welcome to **Torooto**, a minimalist Tarot reading studio, deck archive, and AI-assisted study workspace. This guide matches the current interface and covers drawing spreads, using the Reading Advisor, saving readings with full chat transcripts, switching languages or themes, and managing daily quotas.

## 1. Studio Navigation

The top navigation bar provides the primary sections:

- **Reading (`/`)**: Open the side-by-side Reading Room with the spread table and docked AI `Reading` companion panel.
- **Decks (`/tarot`)**: Browse the full 78-card catalog filtered by suit (`All`, `Major Arcana`, `Cups`, `Wands`, `Swords`, `Pentacles`) or keyword search.
- **Piles (`/piles`)**: View and reopen saved readings, including clarifier slot labels and persisted multi-turn AI chat transcripts (sign in required).
- **Guide**: Open the slide-over **Sanctuary Guide** drawer from any page for questions about using Torooto.

### Appearance and Language Preferences

Day/Night mode and the interface language are no longer in the top bar. Find them in three places:

- **Profile page**: Open the avatar menu, choose **Profile**, and use the **Preferences** section. Pick **Day** or **Night**, and **English**, **Tiếng Việt**, or **繁體中文**.
- **Avatar menu (signed in)**: Quick **Appearance** (`Day` / `Night`) and **Language** (`EN` / `VI` / `繁中`) switches sit above **Sign out**.
- **Preferences button (signed out)**: A small slider icon beside **Sign in** opens the same quick switches.

The language you pick also controls card names, keywords, and meanings in Card Notes and the Decks catalog, the Admin Console, sign-in and registration pages, and the default AI response language. Both choices are saved in your browser.

## 2. Drawing Cards in the Reading Room

Use the inline command strip directly beneath the navigation bar:

1. **Card Count (`1` to `10`)**: Adjust base spread size with `−` and `+`.
2. **Draw Mode (`Auto` vs `Manual`)**: **Auto** shuffles and deals into all slots immediately. **Manual** fans face-down cards along the bottom arc; click or press `Enter` once to raise a card and again to place it into the next open slot.
3. **Reversals (`On` / `Off`)**: Enable or disable reversed (`180°`) card orientations.
4. **Draw Cards / Redeal / Reveal All**: Click **Draw Cards** on the pre-draw screen to deal. Click individual face-down cards to reveal them one at a time, or click **Reveal All** to turn the spread face-up together.
5. **+ Clarifier**: Append clarifier card(s) at any time after base slots are filled—up to the remaining cards in the 78-card deck—without wiping existing cards or your active chat conversation.

On mobile screens (`< 1024px`), use the unified sticky **`Table` / `Reading & Chat`** tabs to switch cleanly between the spread table and the full-height reading chat.

## 3. Docked Reading Panel and Card Notes

The right-side **Reading** companion panel pairs compact slot tabs with your streaming AI conversation:

- Click any slot tab (`I`, `II`, `+III`) to inspect that card's **Card Notes** (`Upright` or `Reversed` meaning, keywords, and toggleable opposite orientation). Face-down cards remain hidden until revealed.
- Click **Ask AI** inside Card Notes to ask about that exact card and position directly inside the chat thread.
- Use the bottom composer (`Ask about your spread…`) to enter a custom question (supports English, Vietnamese, and Traditional Chinese), or select a starter prompt. Click **Stop** anytime while streaming.

## 4. Reading Advisor, Live Steps, and Follow-Up Questions

When the AI agent runs background tools (`get_seeker_history`, `lookup_card_catalog`, `search_tarot_archive`, or `propose_next_step`), a live status strip displays progress while streaming, then collapses into **`Inspect Retrieval Trace`**.

- **Yes/No Spread Sufficiency (`Reading Advisor`)**: For focused questions on spreads of 1–5 cards (up to 2 clarifier rounds), the agent evaluates objectively whether the spread needs extra context. If helpful, a **`READING ADVISOR`** block appears below the reading prose with a 1-sentence reason, clickable follow-up question buttons, and a one-click **`+ Draw N Clarifier(s)`** button using tailored slot labels matching your question.
- **One-Click Clarifier Loop**: Clicking **`+ Draw N Clarifier(s)`** reveals base cards, deals the labeled clarifier card(s) on the table (or waits for you to pick them in **Manual** mode), preserves Turn 1 chat, and runs a concise delta follow-up reading.
- **Inspect Retrieval Trace**: Expand beneath any response to review completed agent steps, PDF book titles, page numbers, and relevance scores.

## 5. Saving Readings and Revisiting Piles

- Click **Save** in the command strip (sign in required) to archive the spread, every card's upright/reversed state, clarifier flags and slot labels (`+ Path A`, `+ Path B`), and your multi-turn consultation transcript.
- If you add clarifiers or ask follow-up questions after saving, **Save** updates the **same** reading in-place rather than creating duplicate rows in **Piles**. Post-save chat turns sync automatically to `/piles/:pileId`.
- Open **Piles** to review saved readings newest-first, see clarifier counts and **`AI reading`** tags, reopen any spread with its full conversation hydrated, or delete old readings.

## 6. Quotas, 24-Hour Free Cache, and Privacy

- **Daily Allowance (`Left Today`)**: Live AI readings and Sanctuary Guide queries share a daily quota displayed beside `Reading`. Quotas reset daily at **00:00 UTC**.
- **Cooldown**: A brief cooldown counts down between fresh live consultations.
- **Free Cached Replays**: Repeating the exact same spread, language, and question within 24 hours replays immediately from cache at **0 credits** and no cooldown.
- **Retrieval-Only Fallback**: If upstream AI capacity pauses temporarily, Torooto returns grounded card meanings and archive excerpts at **0 credits**.
- **Privacy**: Account emails, names, birthdays, and user IDs are never sent to external AI providers. Recent-history checks return only anonymized recurring card names for your signed-in account.

## 7. Frequently Asked Questions

**Can I ask questions in Vietnamese or Traditional Chinese?**
Yes. Type in English, Vietnamese, or Traditional Chinese (繁體中文) in the composer, or change the language in your avatar menu or **Profile → Preferences** (`EN` / `VI` / `繁中`) so general readings, card notes, and Reading Advisor labels match your preferred language.

**Where did the Day/Night and language buttons go?**
They moved to **Profile → Preferences** and the avatar menu (or the Preferences button beside **Sign in** when signed out) to keep the top bar uncluttered.

**Why did the AI suggest drawing more cards on one question but not another?**
The Reading Advisor evaluates whether your drawn spread has enough slots and grounding to answer your specific question—for example, contrasting two options on a single card or resolving an ambiguous ending card. It stops suggesting extra cards once a spread exceeds 5 cards or completes 2 clarifier rounds.

**How many clarifier cards can I draw?**
You can append clarifiers manually across the remaining cards in the 78-card deck without losing your base cards or chat thread.

**Why didn't Save work?**
Make sure all spread slots are filled (especially in Manual mode) and that you are signed in to your Torooto account.
