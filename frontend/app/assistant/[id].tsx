import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, ScrollViewInstance, StyleSheet, Text, TextInput, TextStyle, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useItems } from '../../src/store/items';
import { Button, Disclaimer, LanguageToggle } from '../../src/components/ui';
import { ClaimResult, disclaimer, hasHebrew } from '../../src/lib/mockAI';
import { api } from '../../src/lib/api';
import { getLang } from '../../src/i18n';
import { daysLeft, formatDate, today, toISO } from '../../src/lib/warranty';
import { colors, fonts, radius, shadow } from '../../src/theme';
import { backIcon, StringKey, t, useLang } from '../../src/i18n';
import { motionAllowed, useAdjustments } from '../../src/lib/accessibility';
import { goBack } from '../../src/lib/nav';
import { playSound, setSounds, useSounds } from '../../src/lib/sounds';
import { useBanner } from '../../src/components/Banner';

/** Right-to-left text for Hebrew, left-to-right otherwise, whatever the app language. */
const dir = (rtl: boolean): TextStyle => ({ writingDirection: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' });

type Content = { role: 'user'; text: string } | { role: 'ai'; textKey?: StringKey; result?: ClaimResult };
type Fault = { number: number; text: string };
type Extra = {
  /** The item's chat is split into conversations, one per fault: 1, 2, 3… */
  conversation: number;
  createdAt: string;
  /** The backend's id, once saved. */
  savedId?: string;
  /** The fault this message's conversation is about, for messages loaded from the backend. */
  fault?: Fault;
};
type Message = Content & Extra & { id: number };

/** A message as the backend keeps it (backend/src/messages.ts). */
type SavedMessage = Content & Extra;

/** A message after this many quiet days starts a new conversation. Same number in backend/src/messages.ts. */
const NEW_CONVERSATION_DAYS = 30;
const HISTORY_TIMEOUT_MS = 8000;

type Conversation = { conversation: number; messages: Message[]; fault?: Fault };

/** Groups the messages by conversation and numbers the faults: conversations where the assistant understood the problem. */
function groupConversations(messages: Message[]): Conversation[] {
  const groups: Conversation[] = [];
  for (const m of messages) {
    const last = groups[groups.length - 1];
    if (last?.conversation === m.conversation) last.messages.push(m);
    else groups.push({ conversation: m.conversation, messages: [m] });
  }
  let count = 0;
  for (const g of groups) {
    g.fault = g.messages.find((m) => m.fault)?.fault;
    if (!g.fault) {
      const answer = g.messages.findIndex((m) => m.role === 'ai' && m.result && m.result.verdict !== 'unclear');
      const question = g.messages[answer - 1];
      if (answer >= 0) g.fault = { number: count + 1, text: question?.role === 'user' ? question.text : '' };
    }
    count = g.fault?.number ?? count;
  }
  return groups;
}

/** The answer after the user chose whether the letter mentions the earlier fault. */
function withChoice({ letterRepeat, ...result }: ClaimResult, mentionRepeat: boolean): ClaimResult {
  return { ...result, letter: mentionRepeat ? letterRepeat : result.letter, mentionRepeat };
}

/** Common faults offered as one-tap messages. The texts must match the keywords in backend/src/assistant.ts. */
const QUICK_REPLIES = ['ai.quick.noPower', 'ai.quick.dropped', 'ai.quick.water', 'ai.quick.noise', 'ai.quick.crackedScreen'] as const;

// Screen 6: Warranty AI Assistant & Claim Drafter
export default function Assistant() {
  useLang(); // re-render in the new language when it changes
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getItem } = useItems();
  const router = useRouter();
  const largeText = useAdjustments().textSize >= 150;
  const sounds = useSounds();
  const showBanner = useBanner();
  const item = getItem(id);
  const scroller = useRef<ScrollViewInstance>(null);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  /** The conversation new messages belong to. Unknown when the history did not load: the backend then decides. */
  const [current, setCurrent] = useState<number>();
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<number[]>([]);
  const nextId = useRef(0);
  /** The saving of each answer of this visit, by message id. */
  const saving = useRef(new Map<number, Promise<string | undefined>>());

  // Load the item's earlier conversations. Sending waits for them, to know whether this is a new fault.
  const itemId = item?.id;
  useEffect(() => {
    if (!itemId) return;
    let active = true;
    const done = () => active && setLoading(false);
    const timer = setTimeout(() => {
      done(); // The chat also works without its history.
      active = false;
    }, HISTORY_TIMEOUT_MS);
    api<SavedMessage[]>(`/api/items/${itemId}/messages`)
      .then((saved) => {
        if (!active) return;
        const last = saved[saved.length - 1];
        const quiet = last && Date.now() - Date.parse(last.createdAt) > NEW_CONVERSATION_DAYS * 86_400_000;
        setMessages(saved.map((m) => ({ ...m, id: nextId.current++ })));
        setCurrent(last ? last.conversation + (quiet ? 1 : 0) : 1);
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        done();
      });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [itemId]);

  useEffect(() => {
    scroller.current?.scrollToEnd({ animated: motionAllowed() });
  }, [messages.length, thinking, current]);

  if (!item) {
    return (
      <SafeAreaView style={s.root}>
        <Text style={s.missing}>{t('common.itemMissing')}</Text>
        <Button label={t('common.backToVault')} onPress={() => router.replace('/home')} style={{ margin: 24 }} />
      </SafeAreaView>
    );
  }

  const left = daysLeft(item);
  const busy = thinking || loading;
  const conversation = current ?? 1;
  const groups = groupConversations(messages);
  const past = groups.filter((g) => g.conversation !== conversation);
  const active = groups.find((g) => g.conversation === conversation)?.messages ?? [];

  const add = (content: Content): number => {
    const message: Message = { ...content, id: nextId.current++, conversation, createdAt: new Date().toISOString() };
    setMessages((m) => [...m, message]);
    return message.id;
  };

  const send = async (message: string) => {
    const text = message.trim();
    if (!text || busy) return;
    add({ role: 'user', text });
    playSound('send');
    setThinking(true);
    try {
      await Promise.all(saving.current.values()); // earlier faults are read from the saved chat
      // The assistant runs on the backend (backend/src/assistant.ts).
      let result = await api<ClaimResult>('/api/assistant', {
        method: 'POST',
        body: {
          itemId: item.id,
          description: text,
          lang: getLang(),
          today: toISO(today()),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          conversation: current,
        },
      });
      // Ask about the earlier fault once per conversation.
      const chosen = active.map((m) => (m.role === 'ai' ? m.result?.mentionRepeat : undefined)).find((v) => v !== undefined);
      if (result.letterRepeat && chosen !== undefined) result = withChoice(result, chosen);
      const id = add({ role: 'ai', result });
      playSound('reply');
      saving.current.set(
        id,
        api<{ savedId?: string }>(`/api/items/${item.id}/messages`, { method: 'POST', body: { text, result, conversation: current } })
          .then((r) => r.savedId)
          .catch(() => undefined), // Not saved: the answer is still on the screen.
      );
    } catch {
      add({ role: 'ai', textKey: 'db.error' });
    } finally {
      setThinking(false);
    }
  };

  const chooseRepeat = async (m: Message, mentionRepeat: boolean) => {
    setMessages((all) => all.map((x) => (x.id === m.id && x.role === 'ai' && x.result ? { ...x, result: withChoice(x.result, mentionRepeat) } : x)));
    const savedId = m.savedId ?? (await saving.current.get(m.id));
    if (savedId) await api(`/api/items/${item.id}/messages/${savedId}`, { method: 'PATCH', body: { mentionRepeat } }).catch(() => {});
  };

  const renderMessage = (m: Message) =>
    m.role === 'user' ? (
      <View key={m.id} style={s.userBubble}>
        <Text style={[s.userText, dir(hasHebrew(m.text))]}>{m.text}</Text>
      </View>
    ) : (
      <View key={m.id} style={{ marginBottom: 12 }}>
        {m.textKey ? (
          <View style={s.aiBubble}>
            <Text style={s.aiText}>{t(m.textKey)}</Text>
          </View>
        ) : null}
        {m.result ? <ResultCards result={m.result} onChooseRepeat={(yes) => chooseRepeat(m, yes)} /> : null}
      </View>
    );

  const sendInput = () => {
    if (!input.trim() || busy) return;
    void send(input);
    setInput('');
  };

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}>
          <Ionicons name={backIcon()} size={24} color={colors.text} />
        </Pressable>
        <Text style={s.headerTitle}>{t('ai.title')}</Text>
        <Pressable
          onPress={() => {
            if (sounds.all) setSounds({ chat: !sounds.chat });
            else showBanner({ text: 'sounds.allOff', icon: 'volume-mute-outline', onPress: () => router.push('/account') });
          }}
          accessibilityRole="button"
          accessibilityLabel={t(sounds.all && sounds.chat ? 'sounds.muteChat' : 'sounds.unmuteChat')}
          hitSlop={8}
          style={{ marginInlineEnd: 10 }}
        >
          <Ionicons name={sounds.all && sounds.chat ? 'volume-high-outline' : 'volume-mute-outline'} size={22} color={colors.text} />
        </Pressable>
        <LanguageToggle />
      </View>

      <View style={s.context}>
        <Ionicons name="pricetag-outline" size={16} color={colors.primary} />
        <Text style={s.contextText} numberOfLines={2}>
          {t('ai.context', {
            name: item.name,
            date: formatDate(item.purchaseDate),
            months: item.warrantyMonths,
            left: left < 0 ? t('ai.expired') : left === 1 ? t('status.dayLeft') : t('status.daysLeft', { count: left }),
          })}
        </Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroller} contentContainerStyle={s.chat} keyboardShouldPersistTaps="handled">
          <View style={[s.aiBubble, { marginBottom: 12 }]}>
            <Text style={s.aiText}>{t('ai.greeting')}</Text>
          </View>
          {past.map((g) => {
            const expanded = open.includes(g.conversation);
            const title = g.fault ? t('ai.fault', { n: g.fault.number }) : t('ai.earlierChat');
            const date = formatDate(toISO(new Date(g.messages[0].createdAt)));
            return (
              <View key={g.conversation}>
                <Pressable
                  onPress={() => setOpen((o) => (expanded ? o.filter((n) => n !== g.conversation) : [...o, g.conversation]))}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  style={({ pressed }) => [s.faultHeader, pressed && { opacity: 0.7 }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.faultTitle}>{`${title} · ${date}`}</Text>
                    {g.fault?.text ? <Text style={s.faultText} numberOfLines={1}>{g.fault.text}</Text> : null}
                  </View>
                  <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
                </Pressable>
                {expanded ? g.messages.map(renderMessage) : null}
              </View>
            );
          })}
          {past.length > 0 ? (
            <View style={s.divider}>
              <View style={s.dividerLine} />
              <Text style={s.dividerText}>{t('ai.currentFault')}</Text>
              <View style={s.dividerLine} />
            </View>
          ) : null}
          {active.map(renderMessage)}
          {thinking ? <Text style={s.thinking}>{t('ai.thinking')}</Text> : null}
          {current !== undefined && !busy && active.some((m) => m.role === 'ai' && m.result) ? (
            <Pressable onPress={() => setCurrent(current + 1)} accessibilityRole="button" style={({ pressed }) => [s.newFault, pressed && { opacity: 0.7 }]}>
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={s.editLinkText}>{t('ai.newFault')}</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        {/* With large text the buttons scroll in one row, so the messages keep their space. */}
        <ScrollView
          horizontal={largeText}
          scrollEnabled={largeText}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerStyle={[s.quickReplies, largeText && { flexWrap: 'nowrap', width: 'auto', maxWidth: undefined }]}
        >
          {QUICK_REPLIES.map((key) => (
            <Pressable
              key={key}
              onPress={() => send(t(key))}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => [s.quickReply, pressed && { backgroundColor: colors.badge.active.bg }, busy && { opacity: 0.4 }]}
            >
              <Text style={s.quickReplyText}>{t(key)}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={s.inputBar}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={t('ai.placeholder')}
            placeholderTextColor="#A5ACA8"
            style={s.input}
            multiline
            accessibilityLabel={t('ai.placeholder')}
            onSubmitEditing={sendInput}
          />
          <Pressable
            onPress={sendInput}
            disabled={!input.trim() || busy}
            accessibilityRole="button"
            accessibilityLabel={t('ai.send')}
            style={[s.send, (!input.trim() || busy) && { opacity: 0.4 }]}
          >
            <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        <Disclaimer text={disclaimer()} style={{ paddingBottom: 8 }} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ResultCards({ result, onChooseRepeat }: { result: ClaimResult; onChooseRepeat: (mention: boolean) => void }) {
  const tone = result.verdict === 'covered' ? colors.badge.active : result.verdict === 'unclear' ? colors.badge.soon : colors.badge.expired;
  return (
    <>
      <View style={s.card}>
        <View style={[s.pill, { backgroundColor: tone.bg }]}>
          <Text style={[s.pillText, { color: tone.fg }]}>{result.title}</Text>
        </View>
        <Text style={[s.cardBody, dir(result.lang === 'he')]}>{result.explanation}</Text>
      </View>

      {result.letterRepeat ? (
        <View style={s.card}>
          <Text style={s.cardBody}>{t('ai.repeat.question', { n: result.faultNumber ?? 2 })}</Text>
          <View style={s.repeatActions}>
            <Button label={t('ai.repeat.yes')} onPress={() => onChooseRepeat(true)} style={{ flex: 1 }} />
            <Button label={t('ai.repeat.no')} variant="secondary" onPress={() => onChooseRepeat(false)} style={{ flex: 1 }} />
          </View>
        </View>
      ) : result.letter ? (
        <LetterCard text={result.letter} lang={result.lang} />
      ) : null}
    </>
  );
}

function LetterCard({ text, lang }: { text: string; lang: ClaimResult['lang'] }) {
  const [letter, setLetter] = useState(text);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const copy = async () => {
    const ok = await Clipboard.setStringAsync(letter).catch(() => false);
    setCopyFailed(!ok);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <View style={s.card}>
      <Text style={s.cardTitle}>{lang === 'he' ? 'טיוטת מכתב תביעה' : 'Draft claim letter'}</Text>
      {editing ? (
        <TextInput value={letter} onChangeText={setLetter} multiline style={[s.letterInput, dir(lang === 'he')]} accessibilityLabel={t('ai.letterLabel')} />
      ) : (
        <Text style={[s.letter, dir(lang === 'he')]}>{letter}</Text>
      )}
      <View style={s.letterActions}>
        <Button
          label={copied ? t('ai.copied') : t('ai.copy')}
          icon={copied ? 'checkmark' : 'copy-outline'}
          onPress={copy}
          style={{ flex: 1 }}
        />
        <Pressable onPress={() => setEditing((e) => !e)} accessibilityRole="button" style={s.editLink}>
          <Text style={s.editLinkText}>{editing ? t('ai.done') : t('ai.editDraft')}</Text>
        </Pressable>
      </View>
      {copyFailed ? <Text style={s.copyFailed} accessibilityRole="alert">{t('ai.copyFailed')}</Text> : null}
      <Disclaimer text={disclaimer(lang)} style={{ marginTop: 10 }} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  missing: { fontFamily: fonts.body, fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: 60 },
  header: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  headerTitle: { flexGrow: 1, flexShrink: 1, marginHorizontal: 8, textAlign: 'center', fontFamily: fonts.headline, fontSize: 18, color: colors.text },
  context: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.badge.active.bg,
    marginHorizontal: 20,
    borderRadius: radius.card,
    padding: 10,
    maxWidth: 560,
    alignSelf: 'center',
  },
  contextText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.primary, marginInlineStart: 8 },
  chat: { padding: 20, maxWidth: 560, width: '100%', alignSelf: 'center' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderRadius: 16, borderBottomRightRadius: 4, padding: 12, maxWidth: '85%', marginBottom: 12 },
  userText: { fontFamily: fonts.body, fontSize: 15, color: '#FFFFFF', lineHeight: 21 },
  aiBubble: { alignSelf: 'flex-start', backgroundColor: colors.card, borderRadius: 16, borderBottomLeftRadius: 4, padding: 12, maxWidth: '85%', ...shadow },
  aiText: { fontFamily: fonts.body, fontSize: 15, color: colors.text, lineHeight: 21 },
  thinking: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, fontStyle: 'italic' },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, marginBottom: 12, ...shadow },
  pill: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 6, marginBottom: 10 },
  pillText: { fontFamily: fonts.semi, fontSize: 14 },
  cardTitle: { fontFamily: fonts.headline, fontSize: 16, color: colors.text, marginBottom: 10 },
  cardBody: { fontFamily: fonts.body, fontSize: 15, color: colors.text, lineHeight: 22 },
  letter: { fontFamily: fonts.body, fontSize: 13.5, color: colors.text, lineHeight: 20, backgroundColor: colors.canvas, borderRadius: 8, padding: 12 },
  letterInput: { fontFamily: fonts.body, fontSize: 13.5, color: colors.text, lineHeight: 20, backgroundColor: colors.canvas, borderRadius: 8, padding: 12, minHeight: 220, textAlignVertical: 'top' },
  letterActions: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 14 },
  copyFailed: { fontFamily: fonts.body, fontSize: 13, color: colors.badge.expired.fg, marginTop: 10 },
  repeatActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  faultHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 },
  faultTitle: { fontFamily: fonts.semi, fontSize: 14, color: colors.text },
  faultText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, marginTop: 2 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, marginBottom: 16 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontFamily: fonts.medium, fontSize: 13, color: colors.muted },
  newFault: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 10 },
  editLink: { paddingHorizontal: 6, paddingVertical: 10 },
  editLinkText: { fontFamily: fonts.semi, fontSize: 14, color: colors.primary },
  quickReplies: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 8, maxWidth: 560, width: '100%', alignSelf: 'center' },
  quickReply: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 9 },
  quickReplyText: { fontFamily: fonts.medium, fontSize: 14, color: colors.primary },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6, maxWidth: 560, width: '100%', alignSelf: 'center' },
  input: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 110,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
  },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginInlineStart: 8 },
});
