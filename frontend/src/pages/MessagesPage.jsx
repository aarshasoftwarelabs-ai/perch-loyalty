import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, MessageCircle, Send, Users } from 'lucide-react';
import { apiRequest, formatWhatsAppUrl, getPublicUrl } from '../api';
import { PhoneLockScreenMockup } from '../components/PhoneMockup';

export default function MessagesPage({ merchant }) {
  const [audienceCount, setAudienceCount] = useState(0);
  const [whatsappRecipients, setWhatsappRecipients] = useState([]);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('Aaj 5 baje tak har coffee pe double stamp. Aa jaiye!');
  const [sending, setSending] = useState(false);
  const [sentDone, setSentDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/messages')
      .then((res) => {
        if (!active) return;
        setAudienceCount(res.audience_count);
        setWhatsappRecipients(res.whatsapp_recipients || []);
        setMessages(res.messages);
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSend(e) {
    e.preventDefault();
    if (!body.trim()) return;
    setErrorMsg('');
    setSending(true);
    setSentDone(false);
    try {
      const created = await apiRequest('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          title: merchant?.business_name || 'Offer',
          body: body.trim(),
          audience: 'all',
        }),
      });
      setMessages((prev) => [created, ...prev]);
      setSentDone(true);
      setTimeout(() => setSentDone(false), 2500);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111C16]">New message</h1>
        <p className="text-sm text-[#5E7066] mt-1">
          Koi offer chalana hai? Ek message likho — seedha customer ki lock screen pe.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <form
            onSubmit={handleSend}
            className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-4"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E7F0EA] text-[#143628] text-xs font-bold">
              <Users className="w-3.5 h-3.5" />
              All card holders · {audienceCount}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            <div>
              <textarea
                rows={4}
                maxLength={150}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a short offer or update for your customers..."
                className="w-full p-4 rounded-2xl border border-[#D4DFD8] bg-[#FAFBF9] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#143628] resize-none"
              />
              <div className="flex items-center justify-between mt-2">
                <span className="text-xs font-semibold text-[#6B8074]">{body.length} / 150</span>
                <button
                  type="submit"
                  disabled={sending || !body.trim()}
                  className="px-6 py-2.5 rounded-xl bg-[#D99B26] hover:bg-[#C4891C] text-white text-sm font-extrabold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-60 shadow-sm"
                >
                  {sentDone ? (
                    <>
                      Sent <Check className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Send'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Direct WhatsApp Offer Share */}
          {whatsappRecipients.length > 0 && (
            <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#5E7066]">
                  Send Offer on WhatsApp
                </h2>
                <span className="text-xs font-bold text-emerald-700">
                  {whatsappRecipients.length} mobile contacts
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {whatsappRecipients.map((c) => (
                  <a
                    key={c.id}
                    href={formatWhatsAppUrl(
                      c.phone,
                      `Hi ${c.name}! ${merchant?.business_name || 'BitePass'}: ${body.trim()} — View pass: ${getPublicUrl(
                        `/pass/${c.pass_token}`
                      )}`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    {c.name}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Sent History */}
          <div className="bg-white rounded-3xl border border-[#E2EAE4] p-6 shadow-sm">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#5E7066] mb-3">
              Sent Campaigns
            </h2>
            {messages.length === 0 ? (
              <p className="text-sm text-[#6B8074]">No messages sent yet.</p>
            ) : (
              <div className="space-y-3">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-2xl bg-[#FAFBF9] border border-[#EEF3EF] flex items-start justify-between gap-3"
                  >
                    <p className="text-sm text-[#111C16] font-medium">{m.body}</p>
                    <div className="text-right shrink-0">
                      <span className="text-[11px] font-bold text-[#143628]">
                        {m.recipients_count} sent
                      </span>
                      <div className="text-[10px] text-[#8CA094]">
                        {new Date(m.sent_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Live Lock Screen Preview */}
        <div className="lg:col-span-5 flex justify-center">
          <PhoneLockScreenMockup
            businessName={merchant?.business_name || 'Nexus Café'}
            logoUrl={merchant?.logo_url}
            notificationBody={body}
          />
        </div>
      </div>
    </div>
  );
}
