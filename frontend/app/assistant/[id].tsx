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
import { goBack } from '../../src/lib/nav';

/** Right-to-left text for Hebrew, left-to-right otherwise, whatever the app language. */
const dir = (rtl: boolean): TextStyle => ({ writingDirection: rtl ? 'rtl' : 'ltr', textAlign: rtl ? 'right' : 'left' });

type Message =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'ai'; textKey?: StringKey; result?: ClaimResult };

/** A message as the backend keeps it (backend/src/messages.ts). */
type SavedMessage = { role: 'user'; text: string } | { role: 'ai'; result: ClaimResult };

/** Common faults offered as one-tap messages. The texts must match the keywords in backend/src/assistant.ts. */
const QUICK_REPLIES = ['ai.quick.noPower', 'ai.quick.dropped', 'ai.quick.water', 'ai.quick.noise', 'ai.quick.crackedScreen'] as const;

// Screen 6: Warranty AI Assistant & Claim Drafter
export default function Assistant() {
  useLang(); // re-render in the new language when it changes
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getItem } = useItems();
  const router = useRouter();
  const item = getItem(id);
  const scroller = useRef<ScrollViewInstance>(null);

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, role: 'ai', textKey: 'ai.greeting' },
  ]);

  // Load the item's earlier conversation. Saving waits for it, so a new message is never shown twice.
  const itemId = item?.id;
  const historyLoaded = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    if (!itemId) return;
    let active = true;
    historyLoaded.current = api<SavedMessage[]>(`/api/items/${itemId}/messages`)
      .then((saved) => {
        // Negative ids keep them apart from the messages of this visit. The greeting stays first.
        if (active) setMessages((m) => [m[0], ...saved.map((msg, i) => ({ ...msg, id: i - saved.length })), ...m.slice(1)]);
      })
      .catch(() => {}); // The chat also works without its history.
    return () => {
      active = false;
    };
  }, [itemId]);

  useEffect(() => {
    scroller.current?.scrollToEnd({ animated: true });
  }, [messages, thinking]);

  if (!item) {
    return (
      <SafeAreaView style={s.root}>
        <Text style={s.missing}>{t('common.itemMissing')}</Text>
        <Button label={t('common.backToVault')} onPress={() => router.replace('/home')} style={{ margin: 24 }} />
      </SafeAreaView>
    );
  }

  const left = daysLeft(item);
  const send = (message: string) => {
    const text = message.trim();
    if (!text || thinking) return;
    setMessages((m) => [...m, { id: m.length, role: 'user', text }]);
    setThinking(true);
    // The assistant runs on the backend (backend/src/assistant.ts).
    api<ClaimResult>('/api/assistant', {
      method: 'POST',
      body: { itemId: item.id, description: text, lang: getLang(), today: toISO(today()) },
    })
      .then((result) => {
        setMessages((m) => [...m, { id: m.length, role: 'ai', result }]);
        void historyLoaded.current
          .then(() => api(`/api/items/${item.id}/messages`, { method: 'POST', body: { text, result } }))
          .catch(() => {}); // Not saved: the answer is still on the screen.
      })
      .catch(() => setMessages((m) => [...m, { id: m.length, role: 'ai', textKey: 'db.error' }]))
      .finally(() => setThinking(false));
  };

  const sendInput = () => {
    if (!input.trim() || thinking) return;
    send(input);
    setInput('');
  };

  return (
    <SafeAreaView style={s.root}>
      <View style={s.header}>
        <Pressable onPress={() => goBack(router)} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}>
          <Ionicons name={backIcon()} size={24} color={colors.text} />
        </Pressable>
        <Text style={s.headerTitle}>{t('ai.title')}</Text>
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
          {messages.map((m) =>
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
                {m.result ? <ResultCards result={m.result} /> : null}
              </View>
            ),
          )}
          {thinking ? <Text style={s.thinking}>{t('ai.thinking')}</Text> : null}
        </ScrollView>

        <View style={s.quickReplies}>
          {QUICK_REPLIES.map((key) => (
            <Pressable
              key={key}
              onPress={() => send(t(key))}
              disabled={thinking}
              accessibilityRole="button"
              style={({ pressed }) => [s.quickReply, pressed && { backgroundColor: colors.badge.active.bg }, thinking && { opacity: 0.4 }]}
            >
              <Text style={s.quickReplyText}>{t(key)}</Text>
            </Pressable>
          ))}
        </View>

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
            disabled={!input.trim() || thinking}
            accessibilityRole="button"
            accessibilityLabel={t('ai.send')}
            style={[s.send, (!input.trim() || thinking) && { opacity: 0.4 }]}
          >
            <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
        <Disclaimer text={disclaimer()} style={{ paddingBottom: 8 }} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ResultCards({ result }: { result: ClaimResult }) {
  const tone = result.verdict === 'covered' ? colors.badge.active : result.verdict === 'unclear' ? colors.badge.soon : colors.badge.expired;
  const [letter, setLetter] = useState(result.letter ?? '');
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
    <>
      <View style={s.card}>
        <View style={[s.pill, { backgroundColor: tone.bg }]}>
          <Text style={[s.pillText, { color: tone.fg }]}>{result.title}</Text>
        </View>
        <Text style={[s.cardBody, dir(result.lang === 'he')]}>{result.explanation}</Text>
      </View>

      {result.letter ? (
        <View style={s.card}>
          <Text style={s.cardTitle}>{result.lang === 'he' ? 'טיוטת מכתב תביעה' : 'Draft claim letter'}</Text>
          {editing ? (
            <TextInput value={letter} onChangeText={setLetter} multiline style={[s.letterInput, dir(result.lang === 'he')]} accessibilityLabel={t('ai.letterLabel')} />
          ) : (
            <Text style={[s.letter, dir(result.lang === 'he')]}>{letter}</Text>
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
          <Disclaimer text={disclaimer(result.lang)} style={{ marginTop: 10 }} />
        </View>
      ) : null}
    </>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  missing: { fontFamily: fonts.body, fontSize: 16, color: colors.muted, textAlign: 'center', marginTop: 60 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 10 },
  headerTitle: { flex: 1, marginHorizontal: 8, textAlign: 'center', fontFamily: fonts.headline, fontSize: 18, color: colors.text },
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
