// Every word in the interface, in the three languages our users read.
//
//   hinglish  Hindi in Latin script. The default, and the one most of our
//             users can read fastest — they speak Hindi but learned to read
//             on Latin-script phone keyboards.
//   hi        Devanagari, for readers who are comfortable in it.
//   en        English, for family members and for anyone who prefers it.
//
// Kept in one file on purpose. Copy is design content, and three languages
// scattered across twenty components drift apart within a week — one gets a
// new button label and the others quietly keep the old one.
//
// A few things are never translated: biller names (MSEDCL is MSEDCL), sender
// IDs, amounts, and the language switch's own labels, which are written in
// the language they select so a Hindi reader looks for हिंदी rather than
// "Hindi".

export const LOCALES = ['hinglish', 'hi', 'en'];

// What the <html lang> attribute becomes, so screen readers pick the right
// pronunciation rules.
export const HTML_LANG = { hinglish: 'hi-Latn', hi: 'hi', en: 'en-IN' };

export const strings = {
  hinglish: {
    // --- App chrome ---
    tagline: 'Bolkar bill bhariye',
    balance: 'Khaate mein',
    greeting: (name) => `Namaste, ${name}`,
    blocked_one: '1 farzi message roka gaya',
    blocked_many: (n) => `${n} farzi message roke gaye`,
    blocked_sub: 'Inhe hamne rok diya hai. Paisa nahi gaya.',
    blocked_see: 'Dekhiye',

    tab_talk: 'Boliye',
    tab_bills: 'Bills',
    tab_money: 'Kharche',
    tab_settings: 'Settings',

    starting: 'Shuru ho raha hai…',
    boot_failed: 'App shuru nahi ho paaya',
    boot_hint: 'Database ko kuch second dijiye aur page reload kijiye.',
    offline: 'Internet nahi mil raha. Jawab abhi nahi aa payega.',

    // --- Microphone ---
    mic_idle: 'Bolne ke liye mic dabaiye',
    mic_listening: 'Sun rahe hain — rokne ke liye dabaiye',
    mic_speaking: 'BoloBill bol raha hai',
    mic_thinking: 'Soch rahe hain...',
    try_saying: 'Yeh bolkar dekhiye',
    say_hear: 'Bijli ka bill kitna hai',
    say_pay: 'Bill bhar do',
    say_due: 'Kaun sa bill baaki hai',
    say_help: 'Madad chahiye',
    tap_to_say: 'dabaiye',
    mic_blocked: 'Mic is browser mein nahi chalta',
    listening_now: 'Sun rahe hain…',
    engine_whisper: 'Awaaz Whisper se pehchani ja rahi hai',
    engine_browser: 'Awaaz isi phone par pehchani ja rahi hai',
    engine_none: 'Chrome kholiye, ya neeche ke bade button dabaiye',

    // --- Fallback buttons ---
    or_tap: 'Ya phir yeh dabaiye:',
    btn_hear: 'Bill suno',
    btn_pay: 'Bill bharo',
    btn_help: 'Madad',

    // --- Bills ---
    inbox_empty: 'Abhi koi message nahi aaya hai.',
    paid_chip: 'Bhar diya',
    pay_this: 'Yeh bill bharo',
    due_by: (date) => `${date} tak`,
    scam_title: 'Yeh message asli biller se nahi lagta. Pay mat kijiye.',
    pressure_note: 'Is message mein jaldbaazi karane wale shabd hain.',

    // --- PIN ---
    enter_pin: 'Apna UPI PIN daaliye',
    cancel_payment: 'Rehne dijiye',
    paying: 'Bhugtan ho raha hai…',
    pin_digits: (n) => `${n} of 4 digits entered`,

    // --- Receipt ---
    receipt: 'Rasid',
    receipt_to: 'Kisko',
    receipt_amount: 'Kitna',
    receipt_when: 'Kab',
    receipt_ref: 'Reference',
    receipt_from: 'Bill aaya',

    // --- Money ---
    spent_this_month: 'Is mahine bhara',
    awaiting_approval: 'Manzoori ka intezaar',
    past_bills: 'Pichhle bill',
    every_month: 'Har mahine',
    why: 'Kyun?',
    blocked_chip: 'Roka gaya',
    approve: 'Manzoori dijiye',
    reject: 'Mat bhariye',
    sent_to: (who) => `${who} ko bheja gaya`,
    needs_you: 'Aapki manzoori chahiye',
    loading: 'Dekh rahe hain…',
    no_bills_yet: 'Abhi koi bill nahi bhara gaya.',
    no_record: 'Koi record nahi hai.',
    record_failed: 'Record abhi nahi mil paaya.',
    on_day: (d) => `Har mahine ${d} tarikh`,

    // --- Settings ---
    reply_language: 'Jawab ki bhasha',
    reply_language_note: '"Apne aap" means BoloBill answers in whichever language you speak.',
    trusted_person: 'Bharosemand sadasya',
    trusted_person_note:
      'Agar koi bill alag lage, BoloBill aapse poochhne ke bajaye is vyakti se poochhega. Khaali chhod dijiye to har faisla aapka.',
    field_name: 'Naam',
    field_phone: 'Phone number',
    save: 'Save kijiye',
    saving: 'Save ho raha hai…',
    saved: 'Save ho gaya',
    what_to_say: 'Aap kya keh sakte hain',
    safety: 'Suraksha',
    safety_points: [
      'Har bill ka sender jaancha jaata hai — asli biller ya nahi.',
      'Bharat BillPay se amount milaya jaata hai.',
      'Duplicate aur normal se zyada amount roka jaata hai.',
      'Har payment se pehle naam, amount, aur PIN.',
    ],
    prototype_note: 'Yeh prototype hai: payment simulated hai, asli paisa nahi jaata.',
    demo_again: 'Demo dobara shuru karein',
    demo_again_note: 'Inbox phir se bhar jaayega, balance 8,500 ho jaayega, aur farzi message phir se naya ho jaayega — taaki aap dubara dikha sakein.',
    demo_resetting: 'Shuru kiya jaa raha hai...',
    demo_reset_done: 'Demo phir se taiyaar hai',
    demo_reset_failed: 'Nahi ho paaya. Phir se koshish kijiye.',
    go_home: 'Website',
    inbox_heading: 'Aaye hue message',
    whats_coming: 'Aage kya aa raha hai',
    nothing_coming: 'Abhi kuch baaki nahi hai.',
    next_35_days: 'Agle mahine bharna hoga',
    estimate: 'andaaza',
    due_today: 'aaj',
    in_days: (n) => (n === 1 ? 'kal' : `${n} din mein`),
    enough_left: (left) => `Sab bharne ke baad ${left} bachenge.`,
    not_enough: (balance) => `Aapke paas ${balance} hain — utne nahi hain. Kisi ko bataiye.`,
    agents_heading: 'Har mahine apne aap',
    agents_note: 'Yeh aapke diye hue pakke hukum hain. Har bill phir bhi poori jaanch se guzarta hai.',
    agents_run_now: 'Abhi chalaakar dekhiye',
    agents_running: 'Chal raha hai...',
    agents_done: 'Ho gaya',
    agents_made: (n) => (n === 0 ? 'Abhi koi bill baaki nahi tha.' : `${n} naye bill bane.`),
    agents_failed: 'Nahi chal paaya. Phir se koshish kijiye.',
    agent_on: 'Chaalu',
    agent_off: 'Band',
    next_on: (when) => `aage ${when}`,
    transactions_heading: 'Paise kab nikle',
    providers_heading: 'Kinko paisa jaata hai',
    providers_note: 'Sirf inhi ko. Koi aur maange to woh galat hai.',
    phrases: [
      ['Bijli ka bill kitna hai?', 'Bijli ka bill padhkar sunata hai'],
      ['Kaunsa bill baaki hai?', 'Jo bill baaki hain woh batata hai'],
      ['Bill bhar do', 'Payment shuru karta hai, phir confirm maangta hai'],
      ['Kya yeh bill sach hai?', 'Jaanchta hai ki message asli biller se hai ya nahi'],
      ['Last month ka bill kitna tha?', 'Pichhle mahine se milata hai'],
      ['Ruko', 'Jo ho raha hai woh turant rok deta hai'],
    ],

    // --- Site ---
    site_cta: 'Bolkar dekhiye',
    site_h1_a: 'Bill bharne ke liye',
    site_h1_b: 'bas',
    site_h1_c: 'boliye',
    site_lede:
      'Ghar ke bill bolkar bharne wala assistant. Un maa-baap aur dada-dadi ke liye jinhe app mushkil lagte hain — aur un sab ke liye jinhe kabhi "aaj raat bijli kat jaayegi" wala farzi message aaya ho.',
    site_cta_big: 'Abhi bolkar dekhiye',
    site_cta_note: 'Chalta hua prototype khulega. Na sign-up, na koi app install.',
    site_demo_q: 'Bijli ka bill kitna aaya hai?',
    site_demo_a:
      'Bijli ka bill baarah sau chaalees rupaye hai, 5 December tak. Pichhle mahine se ek sau paintees rupaye zyada hai.',
    site_demo_from: 'VM-MSEDCL se aaya — asli biller',
    site_today: 'Aaj kya hota hai',
    site_today_sub:
      'Har mahine chaar-paanch bill aate hain. Laakhon ghar mein inhe bharne mein aaj bhi poora din lagta hai.',
    site_facts: [
      [
        'Line mein khade rehna padta hai.',
        'Bijli office ka chakkar, subah line mein, ya cyber café ko paisa dekar kisi aur se button dabwana.',
      ],
      [
        'Beta ya beti ka intezaar.',
        'Beta ya beti aaye tab, ya call par time mile tab. Date nikal gayi to late fee, phir disconnection notice.',
      ],
      [
        'Aur farzi message ka darr.',
        '"Aaj raat bijli kat jaayegi. Abhi ₹4,999 is link par bhariye." Yeh sach hai ya nahi, pata karne ka koi aasaan tareeka nahi.',
      ],
    ],
    site_how: 'Kaise chalta hai',
    site_how_sub: 'Chaar step, aur sirf ek mein aapse kuch poochha jaata hai.',
    site_steps: [
      ['Bill apne aap aa jaata hai', 'Aapki ijaazat se bill message padhe jaate hain. Biller, amount aur due date nikal aate hain. Na kuch type karna, na copy.'],
      ['Aap poochhiye', '"Bijli ka bill kitna aaya hai?" — Hindi, English ya dono mein. Jawab bolkar bhi, aur bade akshar mein dikhakar bhi.'],
      ['BoloBill pehle jaanchta hai', 'Paisa jaane se pehle: sender asli biller hai ya nahi, Bharat BillPay amount se sehmat hai ya nahi, yeh bill dobara to nahi, amount normal se zyada to nahi, aur khaate mein kaafi bachega ya nahi.'],
      ['Aap "haan" kahiye, phir PIN', 'Biller aur amount dobara sunaya jaata hai, phir saaf "haan" aur aapka UPI PIN. Kabhi bhi "ruko" kahiye, sab ruk jaata hai.'],
    ],
    site_scam_h: 'Farzi bill? Paisa jaane se pehle ruk jaata hai.',
    site_scam_sub:
      'India ke message niyamon ke mutabik koi utility aapko mobile number se bill nahi bhejti — use VM-MSEDCL jaisa registered header lena padta hai, aur woh brand ke maalik ko hi milta hai. Phone ki SMS screen par dono ek jaise dikhte hain. Yahan nahi.',
    site_verdict_ok: 'Registered header, amount biller se confirm. Bharna surakshit hai.',
    site_verdict_bad: 'Roka gaya, poochha nahi. "Yeh message asli biller se nahi lagta."',
    site_scam_source:
      'BoloBill ismein poochhta nahi, seedha mana kar deta hai. Raat ke nau baje, bijli katne ki dhamki wale message ke turant baad kisi assi saal ke buzurg se "yeh farzi lagta hai, phir bhi bharein?" poochhna — scam isi pal ke liye banaya gaya hai. Mumbai police ne paya ki ek aise giroh ne 80 bijli upbhoktaon se kareeb ₹1.06 crore liye the.',
    site_who: 'Kiske liye',
    site_who_body:
      'bharat mein 2022 mein 60 saal se upar the, aur inke alawa bahut se gaon aur pehli baar smartphone chalane wale log bhi hain jo payment app se door rehte hain.',
    site_who_note:
      'UNFPA India Ageing Report 2023 (14.9 crore, July 2022). Hamare pehle users woh buzurg hain jinke paas Android phone to hai lekin bill aaj bhi line mein lagkar bhara jaata hai — aur woh parivaar jo doosre sheher se yeh sab sambhalte hain.',
    site_close_h: 'Ek baar bolkar dekhiye.',
    site_close_sub:
      'Prototype ek banaye gaye ghar ke saath chalta hai: teen asli bill, ek dobara aaya bill, aur ek farzi message pehle se maujood.',
    site_close_cta: 'Abhi shuru kijiye',
    site_foot: 'BoloBill — bolkar bill bharne wala assistant. Prototype.',
    site_foot_2: 'Payment simulated hai. Asli paisa nahi jaata.',
    skip: 'Seedhe content par jaaiye',
  },

  hi: {
    tagline: 'बोलकर बिल भरिए',
    balance: 'खाते में',
    greeting: (name) => `नमस्ते, ${name}`,
    blocked_one: '1 फ़र्ज़ी मैसेज रोका गया',
    blocked_many: (n) => `${n} फ़र्ज़ी मैसेज रोके गए`,
    blocked_sub: 'इन्हें हमने रोक दिया है। पैसा नहीं गया।',
    blocked_see: 'देखिए',

    tab_talk: 'बोलिए',
    tab_bills: 'बिल',
    tab_money: 'खर्चे',
    tab_settings: 'सेटिंग',

    starting: 'शुरू हो रहा है…',
    boot_failed: 'ऐप शुरू नहीं हो पाया',
    boot_hint: 'डेटाबेस को कुछ सेकंड दीजिए और पेज रीलोड कीजिए।',
    offline: 'इंटरनेट नहीं मिल रहा। जवाब अभी नहीं आ पाएगा।',

    mic_idle: 'बोलने के लिए माइक दबाइए',
    mic_listening: 'सुन रहे हैं — रोकने के लिए दबाइए',
    mic_speaking: 'बोलोबिल बोल रहा है',
    mic_thinking: 'सोच रहे हैं...',
    try_saying: 'यह बोलकर देखिए',
    say_hear: 'बिजली का बिल कितना है',
    say_pay: 'बिल भर दो',
    say_due: 'कौन सा बिल बाकी है',
    say_help: 'मदद चाहिए',
    tap_to_say: 'दबाइए',
    mic_blocked: 'माइक इस ब्राउज़र में नहीं चलता',
    listening_now: 'सुन रहे हैं…',
    engine_whisper: 'आवाज़ Whisper से पहचानी जा रही है',
    engine_browser: 'आवाज़ इसी फ़ोन पर पहचानी जा रही है',
    engine_none: 'Chrome खोलिए, या नीचे के बड़े बटन दबाइए',

    or_tap: 'या फिर यह दबाइए:',
    btn_hear: 'बिल सुनो',
    btn_pay: 'बिल भरो',
    btn_help: 'मदद',

    inbox_empty: 'अभी कोई मैसेज नहीं आया है।',
    paid_chip: 'भर दिया',
    pay_this: 'यह बिल भरो',
    due_by: (date) => `${date} तक`,
    scam_title: 'यह मैसेज असली बिलर से नहीं लगता। पे मत कीजिए।',
    pressure_note: 'इस मैसेज में जल्दबाज़ी कराने वाले शब्द हैं।',

    enter_pin: 'अपना यूपीआई पिन डालिए',
    cancel_payment: 'रहने दीजिए',
    paying: 'भुगतान हो रहा है…',
    pin_digits: (n) => `4 में से ${n} अंक डाले गए`,

    receipt: 'रसीद',
    receipt_to: 'किसको',
    receipt_amount: 'कितना',
    receipt_when: 'कब',
    receipt_ref: 'रेफ़रेंस',
    receipt_from: 'बिल आया',

    spent_this_month: 'इस महीने भरा',
    awaiting_approval: 'मंज़ूरी का इंतज़ार',
    past_bills: 'पिछले बिल',
    every_month: 'हर महीने',
    why: 'क्यों?',
    blocked_chip: 'रोका गया',
    approve: 'मंज़ूरी दीजिए',
    reject: 'मत भरिए',
    sent_to: (who) => `${who} को भेजा गया`,
    needs_you: 'आपकी मंज़ूरी चाहिए',
    loading: 'देख रहे हैं…',
    no_bills_yet: 'अभी कोई बिल नहीं भरा गया।',
    no_record: 'कोई रिकॉर्ड नहीं है।',
    record_failed: 'रिकॉर्ड अभी नहीं मिल पाया।',
    on_day: (d) => `हर महीने ${d} तारीख`,

    reply_language: 'जवाब की भाषा',
    reply_language_note: '"अपने आप" का मतलब है कि आप जिस भाषा में बोलें, जवाब उसी में मिलेगा।',
    trusted_person: 'भरोसेमंद सदस्य',
    trusted_person_note:
      'अगर कोई बिल अलग लगे, बोलोबिल आपसे पूछने के बजाय इस व्यक्ति से पूछेगा। खाली छोड़ दीजिए तो हर फ़ैसला आपका।',
    field_name: 'नाम',
    field_phone: 'फ़ोन नंबर',
    save: 'सेव कीजिए',
    saving: 'सेव हो रहा है…',
    saved: 'सेव हो गया',
    what_to_say: 'आप क्या कह सकते हैं',
    safety: 'सुरक्षा',
    safety_points: [
      'हर बिल का भेजने वाला जाँचा जाता है — असली बिलर है या नहीं।',
      'भारत बिलपे से रकम मिलाई जाती है।',
      'दोबारा आया बिल और सामान्य से ज़्यादा रकम रोकी जाती है।',
      'हर भुगतान से पहले नाम, रकम, और पिन।',
    ],
    prototype_note: 'यह प्रोटोटाइप है: भुगतान नकली है, असली पैसा नहीं जाता।',
    demo_again: 'डेमो दोबारा शुरू करें',
    demo_again_note: 'इनबॉक्स फिर से भर जाएगा, बैलेंस ८,५०० हो जाएगा, और फ़र्ज़ी संदेश फिर से नया हो जाएगा — ताकि आप दोबारा दिखा सकें।',
    demo_resetting: 'शुरू किया जा रहा है...',
    demo_reset_done: 'डेमो फिर से तैयार है',
    demo_reset_failed: 'नहीं हो पाया। फिर से कोशिश कीजिए।',
    go_home: 'वेबसाइट',
    inbox_heading: 'आए हुए संदेश',
    whats_coming: 'आगे क्या आ रहा है',
    nothing_coming: 'अभी कुछ बाकी नहीं है।',
    next_35_days: 'अगले महीने भरना होगा',
    estimate: 'अंदाज़ा',
    due_today: 'आज',
    in_days: (n) => (n === 1 ? 'कल' : `${n} दिन में`),
    enough_left: (left) => `सब भरने के बाद ${left} बचेंगे।`,
    not_enough: (balance) => `आपके पास ${balance} हैं — उतने नहीं हैं। किसी को बताइए।`,
    agents_heading: 'हर महीने अपने आप',
    agents_note: 'ये आपके दिए हुए पक्के हुक्म हैं। हर बिल फिर भी पूरी जाँच से गुज़रता है।',
    agents_run_now: 'अभी चलाकर देखिए',
    agents_running: 'चल रहा है...',
    agents_done: 'हो गया',
    agents_made: (n) => (n === 0 ? 'अभी कोई बिल बाकी नहीं था।' : `${n} नए बिल बने।`),
    agents_failed: 'नहीं चल पाया। फिर से कोशिश कीजिए।',
    agent_on: 'चालू',
    agent_off: 'बंद',
    next_on: (when) => `आगे ${when}`,
    transactions_heading: 'पैसे कब निकले',
    providers_heading: 'किनको पैसा जाता है',
    providers_note: 'सिर्फ़ इन्हीं को। कोई और माँगे तो वह ग़लत है।',
    phrases: [
      ['बिजली का बिल कितना है?', 'बिजली का बिल पढ़कर सुनाता है'],
      ['कौनसा बिल बाकी है?', 'जो बिल बाकी हैं वो बताता है'],
      ['बिल भर दो', 'भुगतान शुरू करता है, फिर पुष्टि माँगता है'],
      ['क्या यह बिल सच है?', 'जाँचता है कि मैसेज असली बिलर से है या नहीं'],
      ['पिछले महीने का बिल कितना था?', 'पिछले महीने से मिलाता है'],
      ['रुको', 'जो हो रहा है वो तुरंत रोक देता है'],
    ],

    site_cta: 'बोलकर देखिए',
    site_h1_a: 'बिल भरने के लिए',
    site_h1_b: 'बस',
    site_h1_c: 'बोलिए',
    site_lede:
      'घर के बिल बोलकर भरने वाला असिस्टेंट। उन माता-पिता और दादा-दादी के लिए जिन्हें ऐप मुश्किल लगते हैं — और उन सबके लिए जिन्हें कभी "आज रात बिजली कट जाएगी" वाला फ़र्ज़ी मैसेज आया हो।',
    site_cta_big: 'अभी बोलकर देखिए',
    site_cta_note: 'चलता हुआ प्रोटोटाइप खुलेगा। न साइन-अप, न कोई ऐप इंस्टॉल।',
    site_demo_q: 'बिजली का बिल कितना आया है?',
    site_demo_a:
      'बिजली का बिल बारह सौ चालीस रुपये है, पाँच दिसंबर तक। पिछले महीने से एक सौ पैंतीस रुपये ज़्यादा है।',
    site_demo_from: 'VM-MSEDCL से आया — असली बिलर',
    site_today: 'आज क्या होता है',
    site_today_sub:
      'हर महीने चार-पाँच बिल आते हैं। लाखों घरों में इन्हें भरने में आज भी पूरा दिन लगता है।',
    site_facts: [
      [
        'लाइन में खड़े रहना पड़ता है।',
        'बिजली ऑफ़िस का चक्कर, सुबह लाइन में, या साइबर कैफ़े को पैसा देकर किसी और से बटन दबवाना।',
      ],
      [
        'बेटा या बेटी का इंतज़ार।',
        'बेटा या बेटी आए तब, या कॉल पर समय मिले तब। तारीख निकल गई तो लेट फ़ीस, फिर कनेक्शन कटने का नोटिस।',
      ],
      [
        'और फ़र्ज़ी मैसेज का डर।',
        '"आज रात बिजली कट जाएगी। अभी ₹4,999 इस लिंक पर भरिए।" यह सच है या नहीं, पता करने का कोई आसान तरीका नहीं।',
      ],
    ],
    site_how: 'कैसे चलता है',
    site_how_sub: 'चार कदम, और सिर्फ़ एक में आपसे कुछ पूछा जाता है।',
    site_steps: [
      ['बिल अपने आप आ जाता है', 'आपकी इजाज़त से बिल मैसेज पढ़े जाते हैं। बिलर, रकम और आख़िरी तारीख निकल आती है। न कुछ टाइप करना, न कॉपी।'],
      ['आप पूछिए', '"बिजली का बिल कितना आया है?" — हिंदी, अंग्रेज़ी या दोनों में। जवाब बोलकर भी, और बड़े अक्षरों में दिखाकर भी।'],
      ['बोलोबिल पहले जाँचता है', 'पैसा जाने से पहले: भेजने वाला असली बिलर है या नहीं, भारत बिलपे रकम से सहमत है या नहीं, यह बिल दोबारा तो नहीं, रकम सामान्य से ज़्यादा तो नहीं, और खाते में काफ़ी बचेगा या नहीं।'],
      ['आप "हाँ" कहिए, फिर पिन', 'बिलर और रकम दोबारा सुनाई जाती है, फिर साफ़ "हाँ" और आपका यूपीआई पिन। कभी भी "रुको" कहिए, सब रुक जाता है।'],
    ],
    site_scam_h: 'फ़र्ज़ी बिल? पैसा जाने से पहले रुक जाता है।',
    site_scam_sub:
      'भारत के मैसेज नियमों के मुताबिक़ कोई भी कंपनी आपको मोबाइल नंबर से बिल नहीं भेजती — उसे VM-MSEDCL जैसा रजिस्टर्ड हेडर लेना पड़ता है, और वह ब्रांड के मालिक को ही मिलता है। फ़ोन की एसएमएस स्क्रीन पर दोनों एक जैसे दिखते हैं। यहाँ नहीं।',
    site_verdict_ok: 'रजिस्टर्ड हेडर, रकम बिलर से पुष्ट। भरना सुरक्षित है।',
    site_verdict_bad: 'रोका गया, पूछा नहीं। "यह मैसेज असली बिलर से नहीं लगता।"',
    site_scam_source:
      'बोलोबिल इसमें पूछता नहीं, सीधा मना कर देता है। रात के नौ बजे, बिजली कटने की धमकी वाले मैसेज के तुरंत बाद किसी अस्सी साल के बुज़ुर्ग से "यह फ़र्ज़ी लगता है, फिर भी भरें?" पूछना — स्कैम इसी पल के लिए बनाया गया है। मुंबई पुलिस ने पाया कि एक ऐसे गिरोह ने 80 बिजली उपभोक्ताओं से क़रीब ₹1.06 करोड़ लिए थे।',
    site_who: 'किसके लिए',
    site_who_body:
      'भारत में 2022 में 60 साल से ऊपर थे, और इनके अलावा बहुत से गाँव और पहली बार स्मार्टफ़ोन चलाने वाले लोग भी हैं जो पेमेंट ऐप से दूर रहते हैं।',
    site_who_note:
      'UNFPA India Ageing Report 2023 (14.9 करोड़, जुलाई 2022)। हमारे पहले उपयोगकर्ता वे बुज़ुर्ग हैं जिनके पास एंड्रॉयड फ़ोन तो है लेकिन बिल आज भी लाइन में लगकर भरा जाता है — और वे परिवार जो दूसरे शहर से यह सब सँभालते हैं।',
    site_close_h: 'एक बार बोलकर देखिए।',
    site_close_sub:
      'प्रोटोटाइप एक बनाए गए घर के साथ चलता है: तीन असली बिल, एक दोबारा आया बिल, और एक फ़र्ज़ी मैसेज पहले से मौजूद।',
    site_close_cta: 'अभी शुरू कीजिए',
    site_foot: 'बोलोबिल — बोलकर बिल भरने वाला असिस्टेंट। प्रोटोटाइप।',
    site_foot_2: 'भुगतान नकली है। असली पैसा नहीं जाता।',
    skip: 'सीधे कंटेंट पर जाइए',
  },

  en: {
    tagline: 'Pay your bills by speaking',
    balance: 'In your account',
    greeting: (name) => `Hello, ${name}`,
    blocked_one: '1 fake message blocked',
    blocked_many: (n) => `${n} fake messages blocked`,
    blocked_sub: 'We stopped these. No money left your account.',
    blocked_see: 'See them',

    tab_talk: 'Talk',
    tab_bills: 'Bills',
    tab_money: 'Spending',
    tab_settings: 'Settings',

    starting: 'Starting…',
    boot_failed: 'The app could not start',
    boot_hint: 'Give the database a few seconds and reload the page.',
    offline: 'No internet connection. Replies will not come through right now.',

    mic_idle: 'Press the microphone to speak',
    mic_listening: 'Listening — press to stop',
    mic_speaking: 'BoloBill is speaking',
    mic_thinking: 'Thinking...',
    try_saying: 'Try saying',
    say_hear: 'How much is the electricity bill',
    say_pay: 'Pay the bill',
    say_due: 'Which bills are due',
    say_help: 'I need help',
    tap_to_say: 'tap',
    mic_blocked: 'The microphone does not work in this browser',
    listening_now: 'Listening…',
    engine_whisper: 'Speech is recognised by Whisper',
    engine_browser: 'Speech is recognised on this phone',
    engine_none: 'Open Chrome, or use the large buttons below',

    or_tap: 'Or tap one of these:',
    btn_hear: 'Hear a bill',
    btn_pay: 'Pay a bill',
    btn_help: 'Help',

    inbox_empty: 'No messages yet.',
    paid_chip: 'Paid',
    pay_this: 'Pay this bill',
    due_by: (date) => `Due ${date}`,
    scam_title: 'This message does not look like it came from the real biller. Do not pay.',
    pressure_note: 'This message uses wording designed to rush you.',

    enter_pin: 'Enter your UPI PIN',
    cancel_payment: 'Not now',
    paying: 'Paying…',
    pin_digits: (n) => `${n} of 4 digits entered`,

    receipt: 'Receipt',
    receipt_to: 'Paid to',
    receipt_amount: 'Amount',
    receipt_when: 'When',
    receipt_ref: 'Reference',
    receipt_from: 'Bill came from',

    spent_this_month: 'Paid this month',
    awaiting_approval: 'Waiting for approval',
    past_bills: 'Past bills',
    every_month: 'Every month',
    why: 'Why?',
    blocked_chip: 'Blocked',
    approve: 'Approve',
    reject: 'Do not pay',
    sent_to: (who) => `Sent to ${who}`,
    needs_you: 'Needs your approval',
    loading: 'Loading…',
    no_bills_yet: 'No bills paid yet.',
    no_record: 'No record found.',
    record_failed: 'Could not load the record.',
    on_day: (d) => `Every month on the ${d}`,

    reply_language: 'Reply language',
    reply_language_note: '"Apne aap" means BoloBill answers in whichever language you speak.',
    trusted_person: 'Trusted family member',
    trusted_person_note:
      'If a bill looks unusual, BoloBill asks this person instead of asking you in the moment. Leave it empty and every decision stays yours.',
    field_name: 'Name',
    field_phone: 'Phone number',
    save: 'Save',
    saving: 'Saving…',
    saved: 'Saved',
    what_to_say: 'What you can say',
    safety: 'Safety',
    safety_points: [
      'Every bill message is checked against the biller’s registered sender.',
      'The amount is confirmed with Bharat BillPay.',
      'Repeats and unusually large amounts are held.',
      'Every payment repeats the biller and amount, then needs your PIN.',
    ],
    prototype_note: 'This is a prototype: payments are simulated and no real money moves.',
    demo_again: 'Start the demo again',
    demo_again_note: 'Refills the inbox, sets the balance back to 8,500, and makes the scam message new again — so you can show the refusal a second time.',
    demo_resetting: 'Starting again...',
    demo_reset_done: 'The demo is ready again',
    demo_reset_failed: 'That did not work. Please try again.',
    go_home: 'Website',
    inbox_heading: 'Messages received',
    whats_coming: 'What is coming',
    nothing_coming: 'Nothing is due right now.',
    next_35_days: 'Due over the next month',
    estimate: 'estimate',
    due_today: 'today',
    in_days: (n) => (n === 1 ? 'tomorrow' : `in ${n} days`),
    enough_left: (left) => `${left} left after all of it.`,
    not_enough: (balance) => `You have ${balance} — that is not enough. Tell someone.`,
    agents_heading: 'Every month, by itself',
    agents_note: 'Standing instructions you have given. Every bill they create still goes through all six checks.',
    agents_run_now: 'Run them now',
    agents_running: 'Running...',
    agents_done: 'Done',
    agents_made: (n) => (n === 0 ? 'Nothing was due yet.' : `${n} new bill${n === 1 ? '' : 's'} created.`),
    agents_failed: 'That did not work. Please try again.',
    agent_on: 'On',
    agent_off: 'Off',
    next_on: (when) => `next ${when}`,
    transactions_heading: 'When money left',
    providers_heading: 'Who gets paid',
    providers_note: 'Only these. Anyone else asking is wrong.',
    phrases: [
      ['Bijli ka bill kitna hai?', 'Reads the electricity bill out'],
      ['Kaunsa bill baaki hai?', 'Lists everything still due'],
      ['Bill bhar do', 'Starts a payment, then asks you to confirm'],
      ['Kya yeh bill sach hai?', 'Checks whether a message is really from the biller'],
      ['Last month ka bill kitna tha?', 'Compares with the previous month'],
      ['Ruko', 'Stops whatever is happening, at any point'],
    ],

    site_cta: 'Try it by voice',
    site_h1_a: 'To pay a bill,',
    site_h1_b: 'just',
    site_h1_c: 'speak',
    site_lede:
      'A voice assistant for paying household bills in India — built for parents and grandparents who find apps hard, and for anyone who has ever been sent a fake "your power will be cut tonight" message.',
    site_cta_big: 'Try it by voice',
    site_cta_note: 'Opens the working prototype. No sign-up, no app to install.',
    site_demo_q: 'How much is the electricity bill?',
    site_demo_a:
      'The electricity bill is 1,240 rupees, due 5 December. That is 135 rupees more than last month.',
    site_demo_from: 'Sent by VM-MSEDCL — the real biller',
    site_today: 'What happens today',
    site_today_sub:
      'Four or five bills arrive every month. For millions of households, paying them still costs a day.',
    site_facts: [
      [
        'Standing in a queue.',
        'A trip to the electricity office, a morning in a queue, or a fee at a cyber café to have someone else tap the buttons.',
      ],
      [
        'Waiting for a son or daughter.',
        'Waiting for them to visit, or to find time on a call. A missed date means a late fee, then a disconnection notice.',
      ],
      [
        'And the fear of a fake message.',
        '"Your electricity will be disconnected tonight. Pay ₹4,999 now at this link." There is no easy way to tell whether it is real.',
      ],
    ],
    site_how: 'How it works',
    site_how_sub: 'Four steps, and only one of them asks anything of you.',
    site_steps: [
      ['The bill arrives on its own', 'Bill messages are read from the phone, with permission. The biller, the amount and the due date are pulled out. Nothing to type, nothing to copy.'],
      ['You ask', '"Bijli ka bill kitna aaya hai?" in Hindi, English or both at once. The answer is spoken aloud and shown in large type.'],
      ['BoloBill checks first', 'Before any money moves: is the sender really the biller, does Bharat BillPay agree with the amount, is this a repeat, is it unusual, will enough be left.'],
      ['You say yes, then your PIN', 'The biller and amount are repeated back, then it waits for a clear yes and your UPI PIN. Say "ruko" at any point and it stops.'],
    ],
    site_scam_h: 'A fake bill stops before the money does.',
    site_scam_sub:
      'Under India’s messaging rules a utility cannot text you from a mobile number — it must use a registered header like VM-MSEDCL, and registering one means owning the brand. On a phone’s own SMS screen these two look identical. Here they do not.',
    site_verdict_ok: 'Registered header, amount confirmed with the biller. Safe to pay.',
    site_verdict_bad: 'Blocked, not queried. "This message is not from the real biller."',
    site_scam_source:
      'BoloBill refuses this outright instead of asking. Asking an eighty-year-old "this looks fake, pay anyway?" at nine at night, right after a message threatening to cut their power, is exactly the moment the scam was built for. Mumbai police found one such ring had taken about ₹1.06 crore from 80 power consumers.',
    site_who: 'Who it is for',
    site_who_body:
      'people in India were aged 60 or over in 2022, alongside many more rural and first-time smartphone users who avoid payment apps entirely.',
    site_who_note:
      'UNFPA India Ageing Report 2023 (149 million, July 2022). Our first users are older adults who already own an Android phone but still pay in queues — and the families who handle those bills from another city.',
    site_close_h: 'Try saying it once.',
    site_close_sub:
      'The prototype runs with a seeded household: three real bills, one re-sent duplicate, and one scam message already waiting.',
    site_close_cta: 'Start now',
    site_foot: 'BoloBill — a voice-first bill assistant. Prototype.',
    site_foot_2: 'Payments are simulated. No real money moves.',
    skip: 'Skip to content',
  },
};

// The big number in the "who it is for" section, written the way each
// audience reads large figures: Indians count in crore, not millions.
export const REACH_FIGURE = {
  hinglish: '14.9 crore',
  hi: '14.9 करोड़',
  en: '149 million',
};
