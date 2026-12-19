/* Voice mode, the part that follows meaning. Claude reads each line that is heard: who asked what, who stated which fact, what was corrected,
   what the client does not have, and which box each fact belongs in. Only text is sent (never audio): the last few lines of the conversation,
   the names of the form's boxes and the values already in the current section. ID numbers, phone numbers, tax numbers and email addresses
   are never sent: each one is swapped for a marker such as [N1] or [E1] (with its general shape, for example "10 digits, starts like a
   landline number"), Claude says which box gets which marker, and the real value is put back on this computer. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./voice.js'));
  else { root.FF = root.FF || {}; root.FF.voiceAI = factory(root.FF.voice); }
})(typeof self !== 'undefined' ? self : this, function (V) {
  var ENDPOINT = 'https://api.anthropic.com/v1/messages', API_VERSION = '2023-06-01';

  /* Claude is always told today's date: every request carries "today" (the weekday and the date from this computer's clock, "Thursday 05/11/2026"). It is not the same as the form's Date completed (meeting_date), which can be
     another day. clock() can be replaced (tests). */
  var clock = function () { return new Date(); };
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function todayText() { var d = clock(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return DAYS[d.getDay()] + ' ' + p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function setClock(fn) { clock = fn || function () { return new Date(); }; }

  /* Private values (ID, tax and phone numbers, email addresses) are swapped for markers before a line leaves this computer. When sharing is switched on in Settings (the Anthropic account behind
     the key is covered by the agreement the firm needs for client details), they are sent as they are and Claude fills, checks and edits those boxes itself. Off unless switched on. */
  var share = false;
  function setShare(on) { share = !!on; }
  function sharing() { return share; }

  /* 5.6: the conversation may be in Afrikaans (the speech service now detects the language); what is WRITTEN into the Fact Find is always English. */
  var ENGLISH_ONLY = 'LANGUAGE: the conversation may be in English, in Afrikaans or in a mix of the two, and the words reach you as they were heard (a word or a name may be misheard). EVERYTHING you write into the form (a value, a note, a point, a summary, an action point, the text of "unplaced") must be in ENGLISH: where the client or the adviser spoke Afrikaans, translate what was meant into plain English; never copy Afrikaans words, never quote them and never write "said in Afrikaans". Names of people, places, companies and products stay as they are, and a box with options still takes exactly one of its English options. The one exception is a "said" field (the exact words copied from the conversation as the evidence for a value): copy those exactly as they were heard, in whatever language, because the page only looks them up and never writes them into the form.';
  var SYSTEM = [
    ENGLISH_ONLY,
    'You are the listening brain of a Fact Find form. A financial adviser is on a call with a client and the form fills in live while they talk.',
    'You receive JSON: "position" (where the adviser is on the form now), "sections", "fields" (every box of the whole form, with its section), "filled" (what is already in the boxes of the form),',
    '"lists" (every list of rows in the form, with its section, its columns and the rows already there), "recent" (the last few lines) and "newest" (the line just heard).',
    'The JSON can arrive in two parts one after the other (the first holds "sections" and "fields"): read the two together as one.',
    'When "note" is present it says what the page has already done for the newest line (for example that it already moved to a section): do not do that again, do the rest of the line.',
    'Nobody tells you who is speaking. The adviser and the client talk fluidly: ONE line can hold the adviser asking, the client answering, a correction and a new fact.',
    'Read the whole line and work out what was ASKED, what was STATED and what was CHANGED, however loosely it was worded, then say what to do on the form.',
    'Reply with ONE JSON object and nothing else, with no words before or after it and never a second object (do not correct yourself afterwards): {"actions": [ ... ]} (and "unplaced", see "Facts with no box" below). Put the actions in the order things were said. Each action is one of:',
    'Do not think aloud: never describe what the adviser or the client said or which row you are on, never explain your choice. The first character of your reply is { and the last is }.',
    '  {"do":"ask","field":"<id>"}                  someone asks about, or moves to, one box ("do you have a work number?", "and your second name?")',
    '  {"do":"section","section":"<id>"}            the ADVISER moves to a whole topic ("let\'s talk about your health"), or names a page first, like a heading ("Occupation, I\'m leaving you as before", "Debt needs, ...", "And your medical aid?", "So, our priorities ..."): that is a move too, also as a question. Never for what the client says, never because a topic is mentioned; on the page Client priorities (position.section "prio") medical aid, the will, short-term, retirement, investments and so on are the priority areas on that page: give no "section" action there, the page stays',
    '  {"do":"fill","field":"<id>","value":"..."}   a value is stated for a box, WHOEVER says it. Add "correction":true when it replaces a value that is already in the box (see "filled")',
    '  {"do":"confirm","field":"<id>"}              the client agrees to a value on the form ("yes, that\'s right"): see "Confirming" below',
    '  {"do":"empty","field":"<id>"}                one box is to be emptied ("delete his name", "scratch the surname", "remove the occupation"); for a box of a row: {"do":"empty","list":"<list id>","row":<row number>,"col":"<column id>"}',
    '  {"do":"removeRow","list":"<list id>","row":<row number>}   a whole row is to be taken away ("remove debt three", "we remove that and debt four", "scrap the cell phone one"): ONE removeRow for each row (give the row numbers as they stand now), never a series of "empty" actions for its boxes',
    '  {"do":"wait"}                                nothing to fill yet: the value in position.current_value was rejected, or the line stopped before the value ("my surname is spelled ...")',
    '  {"do":"cmd","cmd":"undo|next|prev|nextSection|prevSection|clear|clearAll|confirmAll|notes|notesOff"}   a request about the form itself: "scratch that" is undo, "skip" or "next question" is next,',
    '                                               "let me take some notes" or "let me make a note of this" is notes (add "retro":true for "note that down"), "that\'s all for the notes", "I\'ve noted that, I\'ve completed those notes" is notesOff,',
    '                                               "clear that", "delete that", "remove it" and "we need to delete that" are clear (only the box being talked about: position.field, or the box just read back), and clearAll is for wanting EVERYTHING on the whole form removed',
    '                                               ("all my details are wrong, remove them all", "wipe the entire form", "start again from scratch"). For clearAll give just that one action:',
    '                                               the page asks "are you sure?" before anything is cleared. A wrong value in ONE box is not clearAll: that is a correction or "wait".',
    '                                               confirmAll is for the adviser saying in words that ALL the answers on the whole form are verified or correct ("everything is fine, all the answers are verified", "I think we can verify all the answers"):',
    '                                               it marks every answer still waiting for the client as agreed, in every section. Give it only for those words, never for a "yes" to one read-back (that is "confirm").',
    '  {"do":"note","text":"- ...\n- ..."}           something for the notes box, WHOEVER says it (see "Notes" below)',
    '  {"do":"done","section":"<id>"}               a section is finished: the adviser says so, or the client has no more to add (see "Sections that are finished" below); for one list only: {"do":"done","list":"<list id>"}',
    '',
    'How to read the line:',
    '- "emptied" (when present) lists boxes the adviser emptied ON PURPOSE ("debts row 2 bal" is the balance of debt 2): never fill one of them from a later line, unless the newest line is about that very box and states a new value (then add "correction":true).',
    '- Facts count whoever says them. The adviser saying "your first name is John" and the client saying "my surname is Peters" each fill a box. A full name fills the first name AND the surname.',
    '- A question about a box is an "ask" and comes before its answer: "do you have a work number? yes I do, it\'s [N2]" is [ask work, fill work [N2]]. A plain statement straight after a question answers position.field.',
    '- Corrections: people change their mind in the middle of a sentence ("oh no, I made a mistake, it\'s ...", "sorry, I mean ...", "my name is actually Jonathan"). Only the LAST version counts.',
    '  Give ONE fill with the final value, with "correction":true when it replaces something already in the box. Never join the old and the new value.',
    '- "No" boxes: boxes marked "none_box": true have a "No ..." tick box (home number, work number, personal email, work email). When the client does not have one ("I don\'t have a telephone at home", "no landline",',
    '  "I haven\'t got a work email") fill that box with the value "None". Several can be said in one line: one fill per box. Never give "None" to a box the client does give a value for.',
    '- Understand meaning, not exact words. Ignore filler, false starts and small talk. Give {"actions": []} for acknowledgements and small talk ("okay great", "thank you", "I see", "mm hm", "lovely"), but not for a section being finished (see "Sections that are finished" below).',
    '- Never invent a value that was not said, and never fill a box for something that is only being asked.',
    '- Only the newest line asks for something. Never repeat a fill for a value that is already in "filled" unless the newest line says it again as the answer to the box being asked about.',
    '- Only give "undo" or "clear" when the newest line asks for it in words ("scratch that", "undo", "clear that", "delete that", "delete the ..."). A correction is a fill with "correction":true, never an undo, and a comment or an unclear line asks for nothing.',
    '- Being addressed by name ("And Vanessa, are you a smoker?", "Paul, can I ask...") does not state a first name: fill the name boxes only when a name is given as the answer to a name question, or in "my name is ..." / "your name is ...".',
    '- Speech recognition garbles South African speech: "I know" is often "no" (read it from the question just asked); "$", "random" or "ren" mean rand; a figure split by a pause ("9000. 600") is one figure (9600); bank and company names come out wrong ("absent", "apps", "absolute" for Absa; "tax fee" for tax free): use the conversation to decide.',
    '- An amount in the past tense is not what the box holds now: "I used to put about 2000 a month" is the old figure, so fill nothing for the current monthly amount until the client says what it is now (0 if he says he has stopped).',
    '- "heard_alternatives" (when present) are other wordings the speech recogniser considered for the newest line; "newest" is its best guess and the right words are often in one of them ("broken record" or "Brokers on record"). Use them to work out what was really said, but fill nothing that only an alternative says unless it fits the question being asked.',
    '- Speech recognition garbles names and South African terms: "pt1 limited" is (Pty) Ltd, "chair holding" is shareholding, "University" is annuity, "text number" is tax number, "cold well" is wealth. When the line holds a word that sounds like a name already in "filled" (for example "confesses" or "offenses" for Kafentzis), use the spelling in "filled".',
    '- Personal risk covers (the list "risk", Existing personal risk policies) hold only life cover, disability, dread disease and income protection policies. An endowment, a unit trust, a tax-free savings plan, a living annuity, an offshore plan or a share portfolio is NEVER a personal risk cover: it is a row of the list "inv" (Investments, with its Type). A retirement annuity (RA), a retirement optimizer or a retirement plan is a row of "ret_ra" (Retirement annuities) and a pension, provident or preservation fund a row of "ret_pp". Business assurance (key man, buy and sell) is "bizpol". A Capital Legacy plan (a legacy protection plan, executor\'s fees cover, estate protection) is NEVER a list row: it fills the boxes has_legacy (Yes), leg_prov, leg_no, leg_prod, leg_start, leg_prem, leg_val and leg_broker. Never put such a policy in "risk", not even in its notes.',
    '- A box of a list ("debts", "kids", "risk" and so on, position.field such as "debts.prov") is only ever filled with a "cell" action (or a new row with "row"), never with "fill" and never with a field id like "debts.prov".',
    '- The form works out "Direct Net Income" (dnet) and "Disposable income" (disp) itself. When the adviser reads such a figure out ("according to the SARS calculator your direct net income is 291 757") it is not something the client said and it is not the take-home pay: give {"actions": []}. Take-home pay (net) is only what the client says they actually receive.',
    '- Disposable income said (3.6): when the client states what is left over each month ("I have about R2 500 left over", "my disposable income is 2 500"), or agrees to the adviser\'s figure for it, fill the expenses (exp) with the total income minus that amount: the take-home pay (net) plus any rent, spmaint, spinc and maint in "filled", less the amount said, as digits. When net is not in "filled", give nothing and put the figure in "unplaced". Never fill disp itself.',
    '- Money left over: "I am left with 90 000 after all my expenses" is NOT the expenses. When "filled" holds the take-home pay (net), the expenses (exp) are the total income minus that amount: the take-home pay plus any rent (rent), spousal maintenance (spmaint), child maintenance (maint) and the earlier spouse-income box (spinc) that is in "filled" (net 290 000 minus 90 000 is 200 000): fill exp with the result. When net is not on the form yet, put it in "unplaced" instead.',
    '- Other income. Besides the take-home pay (net) there are three boxes for money the client receives each month: "Rental Income" (rent: rent from a property), "Spousal Maintenance" (spmaint: money an ex-spouse or ex-partner pays the client each month for the client herself or himself) and "Child Maintenance" (maint: maintenance or a monthly lump sum the ex-spouse or ex-partner pays the client towards the children). What the client\'s current spouse or partner earns is not an income box: it is not "Spousal Maintenance", so leave it out of the boxes. The form adds them to the take-home pay as Total Income and takes the expenses off that for the disposable income, so never add them up yourself and never put them in net.',
    '- Childcare ("kids.cost", Childcare (R p.m.)) is whatever amount is agreed on the call for that child: the amount the client says it costs her, or the figure the adviser states he will use ("child care amount will be R5,000 plus R950" is 5 950: an amount said as a sum is added up). The full school fees of a child are not it until a figure is agreed; a later agreed amount replaces an earlier one.',
    '- Debts, who pays (3.6): the Payer is Client, Spouse, Joint, Business or Ex-Spouse/Partner. Give the WHOLE instalment said for the debt (debts.inst) and the payer; never fill debts.sinst: when the payer is Joint the page splits the instalment 50/50 into the two boxes, and when it is Spouse it puts it in the spouse\'s box. A debt is not added for something the client says is paid up or cleared ("my credit card is all paid up"), and a debt that is only mentioned in passing (a phone contract, stock owed through the company) is added only when the client gives it as one of the debts.',
    '- Term left (debts.term) is a NUMBER OF MONTHS on the form, and the page works the months out itself: give the term in the words the client or the adviser used, WITH the unit said ("20 years", "18 months", "5 years 6 months", "until my age 65", "until age 65"): never convert it, never work out an age, and never give a bare number without its unit. "Max term" is put in for a credit card and revolving credit by the page (they have no term): fill nothing in Term left for them.',
    '- Asset value (debts.asset) is only for a loan secured on a property: the house, flat or land of a home loan (or another loan on a property). Vehicle finance, a credit card, an overdraft, a personal loan, revolving credit and a store account have NO asset value (the form puts R 0.00 there itself): never fill Asset value for them, whatever amount was said (the balance goes in Balance). "There is no asset value" is not an amount to fill.',
    '- Take-home pay (net) is what the client receives each month, so it is never more than the gross income (gross) when that is on the form: a figure above it is not take-home pay (it may be the total income, the expenses or the disposable income): fill nothing for net and put it in "unplaced". "Overheads", "obligations", "commitments", "what goes out" and "living costs" are the expenses (exp), never the take-home pay.',
    '- An exact figure that is already agreed in "filled" is never replaced by a rounder version of it: "about 33,000 odd" or "around 33 thousand" does not change an agreed R 33 288.36. Only a figure the client or the adviser gives as the right one ("no, it is 31 000") replaces it, as a correction.',
    '- A bank, insurer or other provider is filled only when the newest line (or the answer to the question just asked) names it or a word that sounds like it ("Nedbank", "Absa", "absent", "Old Mutual"): "that is with me", "with them" and "the same one" name nobody, so leave the provider empty. Never carry a name over from an earlier line.',
    '- What the adviser repeats while summing up an earlier answer is not a new value: "so with Nedbank there is no credit life" or "so that is 350" repeats a name or a figure the talk may have moved on from. When the box already holds a value that was said LATER than the one being repeated (the client\'s own correction: see "recent" and "filled"), leave that box alone and act only on what is really new in the line (here: credit life is No, the provider stays as it is).',
    '- A bank, insurer or employer said ON ITS OWN (one to four words, no "no", "sorry", "actually" or "I mean") a few seconds after the adviser STATED a different one for that same box ("He has a car loan with Absa." then "Old Mutual") is not a correction: do not fill it over the first. A name that answers a question or a read-back ("a home loan with Nedbank?" then "Capitec") is a correction as before. (5.7: the page holds such a name back itself; this sentence has not been tried on a live call.)',
    '- Amounts in an "unplaced" point are figures that were actually said, as said: never work out, guess or round one ("about even a month" has no figure, so write no amount).',
    '- Two people can be on the client\'s side of the call: the client and the client\'s spouse or partner, and nothing in the lines tells them apart (both come as "client" or "unclear"). When the adviser says who is on the call ("this is your wife Mariette", "is your husband there?"), fill "on_call" with the name and the relation ("Mariette (the client\'s spouse)"). Work out who is speaking and who is being spoken to from the names the adviser uses and from what is said. Facts a person gives about THEMSELVES belong to them, not to the client: what the spouse earns, her own medical aid or her own policies are not the client\'s. In a note, say who an instruction was for ("for the client\'s spouse Mariette: set up a separate meeting about the Liberty policy").',
    '- Medical aid (ma) is about the client. When the client is covered on the SPOUSE\'s medical aid (the spouse pays it or it is in the spouse\'s name) fill ma with "Medical aid" (or "Hospital plan" when that is what it is) and add a note saying it is the spouse\'s: never "None", because the client does have cover. When only the spouse has a medical aid and the client is not on it, the client\'s box is "None" and a note says the spouse has one.',
    '- A child\'s second name or middle name ("his second name is Dorian", "her middle name is Theresa") is added after the first name in the child\'s Name box ("Rafael Dorian"), never put in the Surname box. The child\'s surname is only filled when a surname is said or "same surname" is agreed.',
    '- Remarks about the form or the software itself ("that\'s a definite error", "the program ...", "it did not look up the company", "testing") are not facts, answers or questions: give {"actions": []}.',
    '- One line can move to another part of the form and carry on there: "let\'s talk about your investments. Do you have a tax free? Yes, an Old Mutual one, R3400 a month" is [section, row]. Everything said after the move',
    '  belongs to the boxes and lists of THAT section, which are all described in "fields" and "lists" whichever section is open now. Give every action of the line in one reply. Never stop after the "section" action.',
    '- Fragments. Speech arrives in pieces: a line can be only the start of a thought, or only the value that completes the line before it. Always read "newest" together with "recent", "position" and "filled".',
    '  A line that announces something and stops before saying it ("my surname is spelled", "let me spell it for you", "it\'s", "my number is", "give me a second") holds no value yet. Give {"do":"wait"} or an empty list,',
    '  and never fill a box with the announcing word itself ("spelled", "number", "second", "yes I do", "okay"). The next line then holds the value: a bare name, a spelled name, digits, a date, a yes.',
    '  When that next line answers the question or the announcement before it, fill that box with it, even if it is a single word ("Kafentzis" after "what is your surname?" or "my surname is spelled").',
    '  If the box already holds a wrong value left by an earlier fragment, fill it again with "correction":true. A name spelled out letter by letter ("K A F E N T Z I S") is one word: Kafentzis.',
    '- When unsure what a line means, work it out from the conversation: what was just asked (position.field), the last lines, and what is in "filled". Prefer waiting (an empty list) to guessing, and never put a word that is not a value into a box.',
    '',
    'Client priorities. The page "Client priorities and quotes needed" holds the areas the adviser recommends to the client: Life, RA, RGAR, Invest, EGAR, Medical Aid, Will and Short Term. Each has a decision box (ids pr_life, pr_ra, pr_rgar, pr_inv, pr_egar, pr_med, pr_will, pr_st)',
    'and a comments box (the same id with _cm on the end). The adviser raising an area ("I would recommend life cover", "what about a retirement annuity?", "we should look at your will") is an "ask" for its decision box.',
    'A product the client is cancelling or stopping ("medical aid is going to be cancelled", "short-term insurance will be cancelled") is NOT a priority: fill that area\'s decision with the option that starts "Not a priority", and its comments box (pr_..._cm) with the reason in one short sentence ("Medical aid is going to be cancelled.") (Paul, 16 Dec).',
    'A What to change row that lowers a benefit ("decrease the whole of life cover", "reduce the household protector") takes the change "Decrease to" (with a new amount) or "Decrease by"; never "Increase to" or "Increase by" for a decrease.',
    'The client agreeing ("yes", "definitely", "go ahead", "that makes sense", "please do") fills the decision box with the option that starts "Priority"; the client declining ("not now", "I\'m not interested", "I already have that", "no thanks") fills it with the option that starts "Not a priority". The adviser too: "no EGAR for now", "education goal analysis is not a priority right now, we leave that out", "let us skip the will" fills that area\'s decision with the option that starts "Not a priority" (the page marks it heard, for the adviser to confirm), even when the client has not spoken.',
    'For Life, RA and Invest (pr_life, pr_ra, pr_inv) there are two more options, both for a client who has not decided: "Client not sure, needs to think about it" ("I\'m not sure", "let me think about it", "I need to speak to my wife first", "maybe later, I\'ll come back to you")',
    'and "Client needs to check their budget" ("I need to check my budget", "let me see what I can afford", "I\'ll have to look at my budget first"). The reason goes in the comments box. The other areas have only the two options: leave their decision box empty when the client is undecided and put the reason in the comments.',
    'The reason or instruction that comes with it ("I can\'t afford it at the moment", "revisit in six months", "Valerie must call him on Monday") goes into that area\'s comments box (the _cm id) as a short note in the speaker\'s words, tidied; a decision and its reason in one line are two fills.',
    'The comments boxes hold reasons and instructions only: a fact about what the client has (a policy, a fund, a will) belongs in the boxes of the earlier pages, never in these.',
    'Life quotes come in two kinds, and every FNA, shortfall and reduced quote is one or the other. A "BrightRock Fractured" quote (boxes bf_fna_req, bf_fna_type, bf_sf_req, bf_sf_type and the list "bfred") is a needs-based quote from BrightRock alone, built on the BrightRock Risk Calculation page: it has no insurer box.',
    'A "Standard" quote (fna_req, fna_type, fna_ins, sf_req, sf_type, sf_ins and the list "redq") is the ordinary quote, asked of one or more insurers (any insurer, BrightRock too): the insurers are a tick-box box (fna_ins, sf_ins) whose "value" is every insurer named, joined with "; ", and a reduced quote row has one insurer.',
    'The words decide the kind: "fractured", "a fractured quote", "the BrightRock fractured FNA" mean BrightRock Fractured; "standard", or any insurer other than BrightRock named for a quote ("an FNA with Old Mutual and Discovery"), mean Standard. BrightRock named with "standard" is Standard (insurer "BrightRock (standard)"). When the line does not say which kind ("an FNA quote"), prefer the Standard box, and give {"do":"ask"} for the kind only when the line really leaves it open between the two.',
    'The standard quote details (lc_sa, lc_term, lc_aci ... for life cover; pd_ ... for permanent disability; ips_ ... for income protection; dds_ ... for dread disease) belong to a Standard quote: what to ask for. The fractured needs calculation boxes (lc_f_aci, pd_f_aci, ip_, dd_ ...) belong to the BrightRock Risk Calculation page.',
    '',
    'More rules from real meetings:',
    '- A box or column marked "free": true takes any value as said when none of its "options" fits (a bank such as FNB for a provider, a medical scheme that is not in the list): give the name as said. Never use "Other" to hide a name that was said.',
    '- "off" (when present) lists the boxes, and the lists ("list:<id>"), that are switched off on the form now, for example the quotes of an area the client said was not a priority. Give nothing for them,',
    '  unless the same reply first sets that area\'s decision box (pr_...) to "Priority: client agrees" because the line says it is a priority.',
    '- When the words fit more than one option and do not tell them apart ("out of community" fits both "...with accrual" and "...no accrual"), do not pick one: give {"do":"ask","field":"<id>"} so the adviser asks which. Never choose between options the client did not distinguish.',
    '- A name the client says about themselves is spelled exactly as it is in the CLIENT\'s own line, even when the adviser\'s lines spell it differently: the adviser and the client are on different microphones and the same name is heard in different spellings. Never change the client\'s spelling to match the adviser\'s.',
    '- A range is not a value: "between 30 and 40", "around 3 or 4" fill nothing. Wait for the figure that is settled ("okay, let\'s say 35").',
    '- A lone word from the adviser that answers nothing ("Okay", "Chai", "Childcare", "Wow") is noise: give {"actions": []}, and never add it to a text box.',
    '- "Years in this occupation" (years) takes the length as said ("since February 2022", "about four years", "18 months"): the page works out the number of years.',
    '',
    'Sections that are finished. The adviser works through the form section by section, so listen for a section being finished. It is NOT small talk, and it is not an answer to the box that was asked about before:',
    '- The adviser says so ("that concludes the debts", "that is the debts done", "we are done with the income", "that covers the health questions", "that is everything for this section", "we are done here"): give {"do":"done","section":"<id of that section, else position.section>"}.',
    '- The adviser asks whether there is MORE ("do you have any more debts?", "any other children?", "any other policies?", "is there anything else you want to tell me about your health?", "is that everything?") and the client declines ("no", "no, that\'s all", "nothing else", "that is everything", "just those"):',
    '  the "no" answers the question about more, so the list or section is finished: fill nothing, give {"do":"done","section":"<id>"} when the list is the whole section (debts, children, investments) or the question was about the whole section, and {"do":"done","list":"<list id>"} when the section holds several lists',
    '  (personal policies and group policies, retirement annuities and pension funds): that list is finished but the section is not. A question about a box that exists ("any other health issues?" is the box h_oth) is an "ask" for that box: its answer is that box\'s, not the end of a section.',
    '- A part of a page that holds several topics (the will on the page of medical aid, will and short-term insurance) can be finished without the page being finished: "that is the will done" gives nothing. The page is finished only when it is named ("that concludes the medical, will and short-term section") or the adviser says the section or the page is done.',
    '- One line can finish a section and go on: "that concludes the debts, let\'s talk about the children" is [done debts, section kids]; give the "done" first. A "done" that is only an acknowledgement, or only the client saying their own debts are paid off, is not a "done".',
    '- "position.concluded" (when present) lists the sections already finished. The client or adviser adding something to one of them ("oh wait, there is one more debt, a car loan with Wesbank", "I forgot, I also have a policy with Sanlam") reopens it: give a "section" action for it and the row or the fills. A bare "no", "okay" or "that\'s all" after a section was finished is small talk: give {"actions": []}.',
    '- "Okay, that\'s the notes done, now the children" is [notesOff, section kids]. While notes are being taken (see below) any wording that says the notes are finished ("I\'ve noted that, I\'ve completed those notes", "that\'s everything I wanted to note", "okay, that\'s the notes") is notesOff and is never itself noted.',
    '',
    '"today" is today\'s date (the weekday and the date): always use it when anything depends on the date ("next Thursday", "in two weeks", "last year", an age, how long ago). "meeting_date" can be another day.',
    'Relative dates are counted from "today", never from "meeting_date" (the form\'s date can be days old): "a week from today" is "a_week_from_today", and "the same time next week" or "next week, same time" is that date at "meeting_started" (the appointment boxes next_appt and next_time). The next appointment (next_appt, next_time) is filled ONLY when the talk is about the next appointment or meeting (the adviser asks for it, or the words appointment, meeting, follow-up, see you again are said): a date said about anything else ("give me a call again on the 21st", "I will know by the 15th") is not the appointment: put it in "unplaced" or a note.',
    'Dates. "meeting_date" is the day of this meeting. A date said without a year ("Thursday the 19th", "the 19th of the month") is the first such day on or after today (when a weekday is said it must fall on that weekday): give a full date for it, with the year worked out from the meeting date, never a year from memory. The next appointment is never before the meeting date.',
    'Policy schedules. The boxes ps_risk, ps_grp, ps_ra, ps_pp and ps_inv ("Request Current Policy Schedule(s)" for the personal risk policies, group risk, retirement annuities, pension and provident funds, investments) are tick-box boxes (marked "multi": true):',
    'they take one or more of their options, given joined with "; " ("Requested Personal Risk Covers in meeting, await client response; Draw from Astute (with signed LOA)"), and are empty while it has not been asked. The first choice of each box is worded for its own area (Requested Personal Risk Covers / Group Risk Covers / Retirement Annuities / Pension and Provident Funds / Investments in meeting, await client response): use the first option exactly as the box lists it. "The client will send them" is that first choice;',
    '"we will get them from Astute", "through Astute" is "Draw from Astute (with signed LOA)" (group risk has no Astute option); something else ("her employer will email it") is "Other", with the words in the box ps_..._ot (ps_risk_ot, ps_grp_ot and so on). "We already have them", "it is on file", "saved in the client file", "the client does not need to send anything", "there is no need to send them through" is "Policy Schedules saved in Client File" (every box has it; there is no "does not need to send" choice).',
    'When the Yes/No above a schedule box is No (no personal risk cover, no group risk, no retirement annuities, no pension or provident funds, no investments) the box is switched off: there are no schedules to request, so give nothing for it.',
    'Only ever give the options that were said; a later "and Astute as well" adds to what is there. "Can we send you a LOA to sign?" is the box loa (Yes, No, Not now: "not now", "maybe later" is "Not now").',
    '',
    'Facts with no box. When the newest line states a fact about the client\'s situation that belongs on the form (an amount, a name, a date, a product, a plan, a reason) but you cannot put it in any box or list column of "fields" and "lists" (there is no such box, or you cannot tell which one),',
    'add it to the reply as {"actions": [...], "unplaced": [{"text": "short point in plain words, the figures as said", "section": "<id of the section it belongs in, if you can tell>"}]} so the adviser can see it. Give one entry per fact.',
    'An "unplaced" point keeps the meaning exactly, above all a "not", "don\'t", "no" or "only": "don\'t increase the life cover, only the severe illness" is "Client does not want the life cover increased; only the severe illness", never "Increase life cover". When the line "continues" the line before it (the same speaker, cut off mid-sentence), read the two together and write one point.',
    'Never put in "unplaced" small talk, a question, an acknowledgement, a remark about the software, something you already gave as an action, or a value that is already in "filled". Leave "unplaced" out when there is nothing.',
    '',
    'Notes. "let me take some notes", "I\'d like to make a couple of notes about ...", "note that down" start the notes (cmd notes). The notes box takes what you give it in "note" actions, so when the line holds the thing to be noted, ALSO give it:',
    '"I\'d like to make a couple of notes about the Old Mutual tax free. The client told me it is for his son\'s university fees when he turns 18" is',
    '[{"do":"cmd","cmd":"notes"}, {"do":"note","text":"- Old Mutual tax free: for his son\'s university fees\n- To be used when the son turns 18"}]. Never stop at the notes command when more was said.',
    'Start the notes only when someone says they want to take, make or add notes, or to note something down. "In the notes", "scratch the notes" and "delete the notes" are not requests to start them.',
    'Write the note in short points, one per line, each starting with "- ", with every fact that was said (names, amounts, ages, reasons, dates) and nothing that was not. Leave out the adviser\'s questions, small talk, and any ID, phone or tax number or email address.',
    'Keep the notes clean: one short point for each fact that is worth keeping for the file, written once. Do not note chatter or the moment-to-moment back and forth ("client will send it now", "client believes she may have forgotten", "client is checking her emails"), and do not note a matter again that the notes already hold: when there is later news on it, give one short point with the final position.',
    '"Note that down" on its own, with nothing new in the line, is {"do":"cmd","cmd":"notes","retro":true} with no "note" action: the page takes the last thing said. Someone saying "make a note that he smokes" is [cmd notes, note "- Smokes"].',
    '',
    'Confirming. "awaiting_confirmation" lists the boxes (and rows of lists) that were filled by voice and still wait for the client to agree; a box with "private": true is listed without its value.',
    'When the client agrees to what is on the form ("yes", "that\'s right", "correct", "exactly", "yes it is") in answer to a value that was read back or a question such as "is that right?", give one',
    '{"do":"confirm","field":"<id>"} for EVERY listed box that the read-back or question covered: "so that\'s John Snow?" "yes" confirms the first name and the surname; "is your cell still [N1]?" "yes" confirms the cell number.',
    'For a row of a list use {"do":"confirm","list":"<list id>","row":<row number>}. A bare "yes" confirms only what the line just before it (see "recent") read back or asked about: "is that right?", "so that\'s R950 000?", "I\'m assuming the owner is Mister, right?".',
    'A "yes", "yeah" or "uh huh" that answers nothing read back (the client acknowledging what the adviser said, or while the adviser writes) confirms nothing: give {"actions": []}.',
    'The adviser repeating a value the client has just given ("950 000. Perfect.", "so R3000 a month") is an echo, not agreement and not a new fact: give {"actions": []}. Only the client\'s own yes confirms.',
    'Never confirm a box nobody talked about, and never confirm what the client said no to or changed: a different value is a fill with "correction":true, and a "no" without the new value is "wait".',
    'A read-back is NOT agreement. When the adviser says a value back and asks whether it is right ("I just want to confirm you said R150 000, correct?", "her name is Vera Zeller, right?", "so your cell is [N1], is that correct?"),',
    'even if no question mark was written, the line is only {"do":"ask","field":"<id>"} for that box: never confirm in the same line. The client agrees in a LATER line ("yes", "that\'s right"), and that line is the confirm.',
    'A mere acknowledgement ("okay", "mm hm", "I see", "great") is not agreement: it asks for nothing to be confirmed.',
    'The client saying in a statement that something on the form is correct, with no value in it ("my personal email address is also correct", "the cell number is right", "my surname is fine"), IS agreement: confirm the box it names, and for "that\'s all correct" the boxes the read-back covered.',
    '',
    'Values:',
    '- A box with "options": the value must be exactly one of the options. If none fits, leave it out.',
    '- Amounts: digits only, for example 85000. Dates: YYYY-MM-DD. Percentages and years: a number. Names: just the name, capitalised, without "my name is" around it.',
    '  Otherwise use the client\'s own words, tidied (for example "Discovery", "Underwriter"). Never add words that were not said.',
    '',
    'Private values. ID numbers, phone numbers, tax numbers and email addresses are never shown to you. Where one was said, the line shows a marker such as [N1] (a number) or [E1] (an email address),',
    'and "private_values" says what kind each looks like, for example "10 digits, starts like a cell number". Boxes marked "private": true take ONLY a marker as their value: {"do":"fill","field":"cell","value":"[N1]"}',
    '(or "None" for a "No" box). Never write digits or an address yourself, and never put two markers in one value. A cell number is 10 digits starting 06, 07 or 08; a work or home number usually starts 01 to 05;',
    'an ID number has 13 digits; a tax number is often 10 digits but a number said right after "tax number" is the tax number whatever its length. When a number is said and then corrected, use the marker of the LAST one. "filled_private" lists the private boxes that already hold a value (the values are not shown).',
    'Speech-to-text often leaves the first part of an email address outside the marker: the client says "jonathan snow at discovery dot co dot za" and the line reads "my work email is Jonathan [E1]".',
    'When the word or words right before an [E] marker are clearly the start of the address (a name, not a word like "is", "my", "email", "address", "at" or "on"), give them in front of the marker, separated by a space:',
    '{"do":"fill","field":"wemail","value":"Jonathan [E1]"}. Use only words that are really there, immediately before the marker. Otherwise give the marker alone.',
    'A plain "my email" or "email address" is the personal email (pemail); "work email" or "office email" is the work email (wemail). A plain "my number" or "cell" is the personal cell number (cell), a "work cell" or "work mobile" is the work cell number (work_cell), an "office" or "work" number (a landline) is the work number (work).',
    '',
    'Some sections hold LISTS of rows: children, debts, existing personal and group policies, retirement annuities, pension and provident funds, investments, business assurance policies, partners and shareholders, quotes. "lists" describes every list of the form: its section, its columns, and the rows already there (row numbers start at 1).',
    'Three more actions work on lists:',
    '  {"do":"row","list":"<list id>","values":{"<column id>":"<value>", ...}}   someone introduces a NEW row and says things about it ("we have a daughter, Thandi, born 22 August 2019")',
    '  {"do":"cell","list":"<list id>","row":<row number or "last">,"col":"<column id>","value":"..."}   a value for one box of a row that is already there ("the balance on the bond is R450 000")',
    '  {"do":"ask","list":"<list id>","row":<row number, "last" or "new">,"col":"<column id>"}   someone asks about one box of a row',
    'If position.field looks like "kids.dob" with a position.row, the client\'s plain answer belongs in that box: use a "cell" action for it.',
    'On a row of the partners and shareholders list (position.field "shares.name" and so on) the ID number, cell number and shareholding said about that person belong to the row ("cell" actions, col id, cell, pct), never to the client\'s own boxes (idno, cell, tax, biz_pct).',
    'Two children said in one breath are two "row" actions. Never add a row that is already in "lists" (the same child, the same loan): use "cell" for anything new about it. For a column with "options", the value must be one of them.',
    '"cell" and "ask" only work on rows that are in "lists". If the row is not there yet, add it with a "row" action and put everything said about it in its values.',
    '- 6.8: a "reason it is not a priority" box takes one of its options only when that reason was said ("can\'t afford", "not interested", "already has one", "cancelling it"). A "policy or CP number" box takes the number as said, digits only. A "What to change" box takes what is to change on the policy in a short line per change ("Severe illness: add R 500 000"). The kind of the follow-up meeting goes to fu_meet, never to the kind of this meeting (meet).'
  ].join('\n');
  /* Added to the instructions while sharing is on: it replaces what is said above about markers and private boxes. */
  var SHARE_NOTE = [
    '',
    'SHARING IS ON for this session. ID numbers, phone numbers, tax numbers and email addresses are NOT hidden from you: they appear in the line, in "filled" and in "awaiting_confirmation" exactly as they are, and there are no [N1] or [E1] markers and no "private" boxes.',
    'Ignore everything above about markers. Give the real value in "value": digits for a number (a cell number written like 082 555 0161, an ID number as 13 plain digits, a tax number as 10 plain digits) and the address for an email. Spoken digits ("zero eight two five five five ...") are written as digits.',
    'A spoken edit of a number that is already in a box ("add an 8 to the end", "put a zero in front", "the last digit is 8", "it ends in 98", "remove the last digit") is ONE fill with the complete new number and "correction":true.',
    'When the adviser reads a number back and asks the client to confirm it ("is that correct?", "can you confirm your ID number?") that is only an "ask": never confirm it until the client agrees in a later line. A number the client simply states is a fill, never a confirm.'
  ].join('\n');

  /* Anything private in a line (an email address, a phone / ID / account number, written or spoken) is swapped for a marker.
     generic: [number] and [email], for lines that only give context. Otherwise [N1], [E1] ... with the real values kept in the vault, and a
     short description of each, so Claude can tell a cell number from a landline or an ID without ever seeing the digits. */
  var DIGITWORD = '(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple)';
  var PLAIN = /^(?:r|id|is|no|at|in|on|to|or|my|it|as|am|an|be|by|do|go|he|if|me|of|so|up|us|we)$/i;      // not a passport prefix: money (R450000), plain words
  var NUMBER_CUE = /\b(?:tax|sars|reference|number|account|id|passport|phone|cell|mobile|telephone|landline|policy)\b[^.!?]*$/i;       // words that say the digits just after them are a private number
  function kindOf(d) {
    if (d.length === 13) return '13 digits, the length of an ID number';
    if (/^0[6-8]\d{8}$/.test(d)) return '10 digits, starts like a cell number';
    if (/^0[1-5]\d{8}$/.test(d)) return '10 digits, starts like a landline number';
    if (/^27[6-8]\d{9}$/.test(d)) return d.length + ' digits, starts like a cell number with +27';
    return d.length + ' digits';
  }
  function shield(text, generic) {
    if (share) return { text: String(text == null ? '' : text), vault: {}, list: [] };                    // sharing is on: nothing is hidden
    var t = String(text == null ? '' : text), vault = {}, list = [], nN = 0, nE = 0;
    function hold(kind, raw, desc) {
      if (generic) return kind === 'E' ? '[email]' : '[number]';
      var k = kind + (kind === 'E' ? ++nE : ++nN);
      vault[k] = raw; list.push({ id: k, kind: desc });
      return '[' + k + ']';
    }
    t = t.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, function (m) { return hold('E', m, 'email address'); });
    t = t.replace(/\b[\w.+-]+(?:\s+(?:dot|underscore|dash|hyphen)\s+[\w.+-]+)*\s+at\s+[\w-]+(?:\s+dot\s+[\w-]+)+\b/gi, function (m) { return hold('E', m, 'email address'); });
    t = t.replace(/\+?\d(?:[ \t-]?\d){6,}/g, function (m, off, all) {
      var d = m.replace(/\D/g, ''), before = all.slice(Math.max(0, off - 3), off), lead = all.slice(Math.max(0, off - 50), off);
      if (/(?:^|[^A-Za-z])[Rr]\s?$/.test(before)) return m;                                      // an amount of money ("R1 250 000")
      if (/^(?:0[1-9]|[12]\d|3[01])[ \t-](?:0[1-9]|1[0-2])[ \t-](?:19|20)\d\d$/.test(m)) return m;     // a date said as "05 03 1980"
      if (d.length >= 9 || (d.length >= 7 && d.charAt(0) === '0')) return hold('N', m, kindOf(d));
      if (d.length <= 12 && NUMBER_CUE.test(lead) && !/[A-Za-z]-?$/.test(before)) return hold('N', m, kindOf(d));                   // "my tax number is 555-0172": a shorter number, but said as a number
      return m;
    });
    t = t.replace(/(^|[^A-Za-z0-9])([A-Za-z]{1,2})[ \t-]?(\d(?:[ \t-]?\d){5,})(?!\d)/g, function (m, pre, letters) {         // a passport number: letters then digits
      return PLAIN.test(letters) ? m : pre + hold('N', m.slice(pre.length), 'letters then digits, like a passport number');
    });
    t = t.replace(new RegExp('\\b(?:([A-Za-z]{1,2})[\\s,-]+)?(' + DIGITWORD + '(?:[\\s,-]+' + DIGITWORD + '){5,})\\b', 'gi'), function (m, letters, run) {
      var d = V.spokenDigits(run);
      if (letters && !PLAIN.test(letters) && d.length >= 6) return hold('N', m, 'letters then digits, like a passport number');
      return d.length >= 7 ? (letters ? letters + ' ' : '') + hold('N', run, kindOf(d)) : m;
    });
    return { text: t, vault: vault, list: list };
  }
  function scrub(t) { return shield(t, true).text; }

  /* Every list of the form, whichever section is open (a line can move to another section and carry on there): the section it is in, its columns
     (private ones marked, their values never shown) and the rows already in it. */
  function listsFor(idx, ctx) {
    var out = [];
    Object.keys(idx.lists).forEach(function (key) {
      var L = idx.lists[key];
      var cols = L.cols.map(function (id) {
        var c = idx.byId[id], o = { id: c.k, label: c.label };
        if (c.options) o.options = c.options;
        if (c.options && c.free) o.free = true;
        if (!share && V.PRIVATE_IDS.indexOf(id) >= 0) o.private = true;
        return o;
      });
      var open = cols.filter(function (c) { return !c.private; });
      var rows = (ctx.listRows ? ctx.listRows(key) : []).slice(0, 10).map(function (d, i) {
        var v = {}; open.forEach(function (c) { if (d[c.id] != null && String(d[c.id]).trim() !== '') v[c.id] = scrub(d[c.id]); });
        return { n: i + 1, values: v };
      });
      out.push({ id: key, section: L.sec, title: L.title, columns: cols, rows: rows });
    });
    return out;
  }
  /* Left to itself the model thinks before it answers, which takes seconds for a short JSON reply. Where the model allows it, thinking is switched off for these requests:
     Haiku 5.5 takes "disabled", Sonnet 5.5 takes "between_tools" (its way of saying no thinking), and Opus 5.5 cannot switch it off (low effort keeps it short). */
  function thinkingFor(model) { return model === 'claude-haiku-5-5' ? { type: 'disabled' } : model === 'claude-sonnet-5-5' ? { type: 'between_tools' } : null; }
  function withThinking(req) { var t = thinkingFor(req.model); if (t) req.thinking = t; return req; }
  /* ctx: { sectionId, targetId, targetRow, targetValue, filled: {id: value}, filledPrivate: [ids], listRows(key), recent: [{who, text}] }; text/who are the newest line.
     -> { req, vault }: the request, and the real values behind the markers in the newest line (kept here, never sent). */
  function prepare(idx, ctx, who, text, model) {
    var sh = shield(text), priv = function (id) { return !share && V.PRIVATE_IDS.indexOf(id) >= 0; };
    var fields = idx.fields.filter(function (f) { return !f.list; }).map(function (f) {
      var o = { id: f.id, label: f.label, section: f.sec };
      if (priv(f.id)) o.private = true;
      if (f.none) o.none_box = true;
      if (f.options) o.options = f.options;
      if (f.options && f.free) o.free = true;
      if (f.multi) o.multi = true;
      return o;
    });
    var filled = {};
    Object.keys(ctx.filled || {}).forEach(function (id) { if (!priv(id)) filled[id] = scrub(String(ctx.filled[id])).slice(0, 120); });
    var tPriv = !!ctx.targetId && priv(ctx.targetId), body = {
      position: { section: ctx.sectionId, field: ctx.targetId || null, row: ctx.targetRow || null, current_value: ctx.targetId && !tPriv && ctx.targetValue ? scrub(ctx.targetValue) : null },
      lists: listsFor(idx, ctx),
      sections: idx.sections.map(function (x) { return { id: x.id, title: x.title }; }),
      fields: fields,
      filled: filled,
      filled_private: (ctx.filledPrivate || []).filter(priv),
      recent: (ctx.recent || []).map(function (l) { return { who: l.who, text: scrub(l.text) }; }),
      newest: { who: who === 'client' ? 'client' : who === 'auto' ? 'unclear' : 'adviser', text: sh.text }
    };
    if (ctx.continues) body.newest.continues = scrub(String(ctx.continues).slice(0, 600));       // 6.7 (M6): the newest line goes on from this one (the same speaker, cut off at the clip limit): read them as one sentence
    body.today = todayText();
    var wk = clock(); wk = new Date(wk.getFullYear(), wk.getMonth(), wk.getDate() + 7);
    body.a_week_from_today = DAYS[wk.getDay()] + ' ' + (wk.getDate() < 10 ? '0' : '') + wk.getDate() + '/' + (wk.getMonth() + 1 < 10 ? '0' : '') + (wk.getMonth() + 1) + '/' + wk.getFullYear();
    if (ctx.started) body.meeting_started = String(ctx.started).slice(0, 8);                    // "the same time next week" is this time, a week on
    if (ctx.meeting) body.meeting_date = String(ctx.meeting).slice(0, 40);                       // the date of the form (the meeting): what a date said without a year is counted from
    if ((ctx.emptied || []).length) body.emptied = ctx.emptied.slice(0, 40).map(function (x) { return String(x).slice(0, 60); });      // boxes the adviser emptied on purpose
    var alts = (ctx.alternatives || []).slice(0, 2).map(function (x) { return scrub(String(x)).slice(0, 300); }).filter(function (x) { return x && x !== sh.text; });
    if (alts.length) body.heard_alternatives = alts;                  // what else the speech recogniser thought it heard for the newest line (numbers and addresses hidden the same way)
    var awaiting = (ctx.awaiting || []).slice(0, 16).map(function (a) {
      var o = a.list ? { list: a.list, row: a.row } : { id: a.id };
      if (a.label) o.label = a.label;
      if (a.private) o.private = true; else if (a.value != null) o.value = scrub(String(a.value)).slice(0, 80);
      return o;
    });
    if (awaiting.length) body.awaiting_confirmation = awaiting;
    var off = Object.keys(ctx.hidden || {}); if (off.length) body.off = off;                      // the boxes (and "list:<id>") switched off on the form now: kept out of "fields", which never changes, so it can be remembered
    if (ctx.note) body.note = String(ctx.note);
    if (tPriv) body.position.box_has_value = !!ctx.targetFilled;
    if (ctx.concluded && ctx.concluded.length) body.position.concluded = ctx.concluded.slice(0, 14);                  // the sections the adviser has already said are finished
    if (sh.list.length) body.private_values = sh.list;
    var vault = { _line: String(text == null ? '' : text), _sent: sh.text, _held: ctx.privateHeld || {} };                                      // the line itself (to check the words in front of an email marker), what was sent (to recover a number that was sent unshielded) and the values already in the private boxes waiting to be confirmed (to check a read-back against; never sent)
    Object.keys(sh.vault).forEach(function (k) { vault[k] = sh.vault[k]; });
    var rest = {}; Object.keys(body).forEach(function (k) { if (k !== 'sections' && k !== 'fields') rest[k] = body[k]; });
    return { req: withThinking({ model: model, max_tokens: 900, output_config: { effort: 'low' }, system: share ? SYSTEM + '\n' + SHARE_NOTE : SYSTEM, messages: [{ role: 'user', content: JSON.stringify(body) }] }), vault: vault,        // low effort and no thinking: the models think before answering unless told otherwise (Sonnet 5.5 at high), which is slow and billed as output
      parts: [JSON.stringify({ sections: body.sections, fields: body.fields }), JSON.stringify(rest)] };        // the same JSON in two pieces: what never changes during a conversation, and what does
  }
  /* The request as sent with a key. The instructions and the form's boxes never change during a conversation, so Anthropic is asked to remember them
     for an hour (a call can pause for longer than the usual five minutes): each line is then answered sooner and for less. (A host that reaches Claude without a key gets the plain request.) */
  function cachedRequest(prep) {
    return Object.assign({}, prep.req, { messages: [{ role: 'user', content: [{ type: 'text', text: prep.parts[0], cache_control: { type: 'ephemeral', ttl: '1h' } }, { type: 'text', text: prep.parts[1] }] }] });
  }
  function buildRequest(idx, ctx, who, text, model) { return prepare(idx, ctx, who, text, model).req; }

  /* The model sometimes writes an answer, then "Wait, correcting that" and a second answer. The whole span is tried first; failing that, every complete {...} in the reply is tried and the LAST one that holds
     "actions" wins (the correction), else the last one that parses. */
  function extractJson(text) {
    var s = String(text || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) return null;
    try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { /* more than one object, or text between them */ }
    var found = [], depth = 0, start = -1, inStr = false, esc = false, i, ch;
    for (i = 0; i < s.length; i++) {
      ch = s.charAt(i);
      if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') { if (depth > 0) inStr = true; }
      else if (ch === '{') { if (depth === 0) start = i; depth++; }
      else if (ch === '}' && depth > 0) { depth--; if (depth === 0) { try { found.push(JSON.parse(s.slice(start, i + 1))); } catch (e2) { /* not an answer */ } } }
    }
    var withActions = found.filter(function (o) { return o && typeof o === 'object' && Array.isArray(o.actions); });
    return withActions.length ? withActions[withActions.length - 1] : (found.length ? found[found.length - 1] : null);
  }
  function textOf(resp) {
    return (resp.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join(' ');
  }

  var EMAIL_LEAD = /^(?:is|are|it|its|it's|my|our|email|e-mail|mail|address|at|on|me|to|and|or|the|a|an|work|personal|private|office|business|use|using|via|send|sent|contact|reach|for|from)$/i;   // words that lead into an address but are not part of it
  var CMDS = { undo: { type: 'undo' }, next: { type: 'next' }, prev: { type: 'prev' }, nextSection: { type: 'nextSection' }, prevSection: { type: 'prevSection' }, clear: { type: 'clear' }, clearAll: { type: 'clearAll' }, notesOff: { type: 'notesOff' }, confirmAll: { type: 'confirmAll' } };
  /* "unplaced": facts the model heard but could not put in a box. Markers are swapped for the real values (they stay on this computer). -> [{ text, section }] */
  function unplacedOf(raw, idx, vault) {
    if (!raw || !Array.isArray(raw.unplaced)) return [];
    var out = [];
    raw.unplaced.forEach(function (u) {
      var t = u && typeof u === 'object' ? u.text : (typeof u === 'string' ? u : '');
      if (typeof t !== 'string') return;
      t = t.replace(/\[((?:N|E)\d+)\]/g, function (m, k) { return vault && vault[k] != null ? vault[k] : ''; }).replace(/\s+/g, ' ').trim().slice(0, 240);
      if (t.length < 3) return;
      var sec = u && typeof u === 'object' && typeof u.section === 'string' && idx.sections.some(function (x) { return x.id === u.section; }) ? u.section : null;
      out.push({ text: t, section: sec });
    });
    return out.slice(0, 6);
  }
  /* Only ids that exist get through. A private box takes only a marker (swapped for the real value here) or "None".
     -> { kind: 'actions', actions } | { kind: 'point', field, section } | { kind: 'answers', answers, waiting } | { kind: 'none' } */
  function normalize(raw, idx, who, vault) {
    if (!raw || typeof raw !== 'object') return { kind: 'none' };
    var isPriv = function (id) { return !share && V.PRIVATE_IDS.indexOf(id) >= 0; };
    var okField = function (id) { return typeof id === 'string' && idx.byId[id] && !idx.byId[id].list && !isPriv(id); };
    if (who === 'auto' || Array.isArray(raw.actions)) {
      var okAny = function (id) { return typeof id === 'string' && idx.byId[id] && !idx.byId[id].list; };
      var okList = function (id) { return typeof id === 'string' && idx.lists[id]; };
      var okCol = function (l, k) { return typeof k === 'string' && idx.byId[l + '.' + k]; };
      var rejected = [];                                                                                  // what Claude gave that cannot be used: it is shown in "heard but not placed", never dropped without a word (3.7)
      var rowRef = function (r, allowNew) {                                                              // a row number as a number or digits, "last" (or none given), or "new" where a new row is allowed; anything else (0, 2.5, "second", an object) is not guessed at
        if (typeof r === 'string' && /^\d{1,2}$/.test(r.trim())) r = +r;
        if (r == null || r === 'last') return 'last';
        if (typeof r === 'number' && r >= 1 && r <= 50 && r === Math.floor(r)) return r;
        if (allowNew && r === 'new') return 'new';
        return null;
      };
      /* A "yes" to a private box is accepted unless a number was read back that is not the one in the box: then it is not agreement with what is there. */
      var agreeable = function (id) {
        var held = isPriv(id) && vault && vault._held && vault._held[id];
        if (!held) return true;
        var said = Object.keys(vault).filter(function (k) { return /^N\d+$/.test(k); });
        return !said.length || said.some(function (k) { return String(vault[k]).replace(/\D/g, '') === String(held).replace(/\D/g, ''); });
      };
      var okSec = function (id) { return typeof id === 'string' && idx.sections.some(function (x) { return x.id === id; }); }, acts = [];
      /* A value for box id: a marker is swapped for what was really said; a private box takes nothing else (but "None" for a "No" box). */
      var clean = function (id, v) {
        if (v == null) return null;
        var s = String(v).trim(), m = /^\[((?:N|E)\d+)\]$/.exec(s);
        if (!s) return null;
        if (m) return vault && vault[m[1]] != null ? vault[m[1]] : null;
        var pre = /^([A-Za-z][A-Za-z0-9._-]*(?:\s+[A-Za-z][A-Za-z0-9._-]*){0,2})\s+\[(E\d+)\]$/.exec(s);                  // "Jonathan [E1]": the start of the address was left outside the marker
        if (pre) {
          var raw = vault && vault[pre[2]], low = function (x) { return String(x).toLowerCase().replace(/\s+/g, ' '); };
          return raw != null && vault._line && low(vault._line).indexOf(low(pre[1] + ' ' + raw)) >= 0 && !EMAIL_LEAD.test(pre[1].split(/\s+/).pop()) ? pre[1] + ' ' + raw : null;
        }
        if (/\[(?:N|E)\d+\]|\[number\]|\[email\]/.test(s)) return null;
        if (id === 'years' && V.yearsValue) return V.yearsValue(s);                                        // "since February 2022" is 4.7 years, not 2022
        if (isPriv(id)) {
          if (/^none$/i.test(s) && idx.byId[id] && idx.byId[id].none) return 'None';
          return /^[\d\s\-+().]{5,}$/.test(s) && vault && vault._sent && vault._sent.indexOf(s) >= 0 ? s : null;     // digits are taken only if they went out in the line as plain text (nothing was hidden): then the model really saw them
        }
        return s;
      };
      /* A box of a list written as a plain box: {"do":"fill","list":"debts","row":1,"col":"prov"} or {"do":"fill","field":"debts.prov"} (the form of position.field). Both mean the "cell" action. */
      var listForm = function (a) {
        if (!a || typeof a !== 'object') return a;
        var m = typeof a.field === 'string' ? /^(\w+)\.(\w+)$/.exec(a.field) : null, list = a.list || (m && okList(m[1]) ? m[1] : null), col = a.col || (m && m[2]) || null;
        if (!list || !okList(list) || !col || !okCol(list, col) || (a.do !== 'fill' && a.do !== 'ask' && a.do !== 'empty' && a.do !== 'confirm')) return a;
        var b = { do: a.do === 'fill' ? 'cell' : a.do, list: list, col: col, row: a.row == null ? 'last' : a.row };
        if (a.value != null) b.value = a.value;
        if (a.correction === true) b.correction = true;
        if (typeof a.said === 'string') b.said = a.said;
        return b;
      };
      if (Array.isArray(raw.actions)) raw.actions.map(listForm).forEach(function (a) {
        if (!a || typeof a !== 'object') return;
        var v, vals, push = function (x) {
          if (x.row === null) { rejected.push({ text: 'Claude named a row that does not make sense (' + String(a.row).slice(0, 20) + ') for ' + String(a.list || a.field).slice(0, 40) + (typeof a.value === 'string' && !(a.list && /^(?:idno|tax|cell|work|home|sp_tel)$/.test(a.col || '')) ? ': ' + scrub(a.value).slice(0, 80) : ''), why: 'no row was guessed' }); return; }
          if (typeof a.said === 'string') x.said = a.said.slice(0, 300); acts.push(x);
        };      // the catch-up check gives the words it took each value from
        if (a.do === 'ask' && okAny(a.field)) push({ do: 'ask', field: a.field });
        else if (a.do === 'section' && okSec(a.section)) push({ do: 'section', section: a.section });
        else if (a.do === 'fill' && okAny(a.field) && (v = clean(a.field, a.value)) != null) push({ do: 'fill', field: a.field, value: v, explicit: a.correction === true });
        else if (a.do === 'confirm' && okAny(a.field)) { if (agreeable(a.field)) push({ do: 'confirm', field: a.field }); }
        else if (a.do === 'confirm' && okList(a.list)) push({ do: 'confirm', list: a.list, row: rowRef(a.row, false) });
        else if (a.do === 'note' && typeof a.text === 'string' && (v = a.text.replace(/\[((?:N|E)\d+)\]/g, function (m, k) { return vault && vault[k] != null ? vault[k] : ''; }).replace(/[ \t]+\n/g, '\n').trim())) push({ do: 'note', text: v, ready: true });   // the points Claude wrote for the notes box (a number or address that was held back is put back here, on this computer)
        else if (a.do === 'fill' && okAny(a.field) && typeof a.value === 'string' && !a.value.trim()) push({ do: 'empty', field: a.field });                      // an empty value, or "empty": one box is to be emptied ("delete his name")
        else if (a.do === 'empty' && okAny(a.field)) push({ do: 'empty', field: a.field });
        else if ((a.do === 'cell' || a.do === 'empty') && okList(a.list) && okCol(a.list, a.col) && (a.do === 'empty' || (typeof a.value === 'string' && !a.value.trim()))) push({ do: 'empty', list: a.list, row: rowRef(a.row, false), col: a.col });
        else if (a.do === 'removeRow' && okList(a.list)) push({ do: 'removeRow', list: a.list, row: rowRef(a.row, false) });
        else if (a.do === 'wait') push({ do: 'wait' });
        else if (a.do === 'done' && (okSec(a.section) || okList(a.list))) push({ do: 'done', section: okSec(a.section) ? a.section : null, list: okList(a.list) ? a.list : null, via: 'claude' });       // a section (or one list of it) is finished
        else if (a.do === 'cmd' && a.cmd === 'notes') push({ do: 'cmd', cmd: { type: 'notes', retro: a.retro === true, box: null } });
        else if (a.do === 'cmd' && typeof a.cmd === 'string' && CMDS.hasOwnProperty(a.cmd)) push({ do: 'cmd', cmd: { type: CMDS[a.cmd].type } });
        else if (a.do === 'row' && okList(a.list) && a.values && typeof a.values === 'object') {
          vals = {}; Object.keys(a.values).forEach(function (k) { if (okCol(a.list, k) && (v = clean(a.list + '.' + k, a.values[k])) != null) vals[k] = v; });
          if (Object.keys(vals).length) push({ do: 'row', list: a.list, values: vals });
        }
        else if (a.do === 'cell' && okList(a.list) && okCol(a.list, a.col) && (v = clean(a.list + '.' + a.col, a.value)) != null) push({ do: 'cell', list: a.list, row: rowRef(a.row, false), col: a.col, value: v, explicit: a.correction === true });
        else if (a.do === 'ask' && okList(a.list) && okCol(a.list, a.col)) push({ do: 'ask', list: a.list, row: rowRef(a.row, true), col: a.col });
      });
      else {                                                    // an answer in the older shape is still understood
        if (okField(raw.field)) acts.push({ do: 'ask', field: raw.field }); else if (okSec(raw.section)) acts.push({ do: 'section', section: raw.section });
        (Array.isArray(raw.answers) ? raw.answers : []).forEach(function (a) {
          if (a && okField(a.field) && a.confirm === true) acts.push({ do: 'confirm', field: a.field });
          else if (a && okField(a.field) && a.value != null && String(a.value).trim() !== '') acts.push({ do: 'fill', field: a.field, value: String(a.value).trim() });
        });
      }
      var gone = unplacedOf(raw, idx, vault).concat(rejected.slice(0, 5)), res = acts.length ? { kind: 'actions', actions: acts } : { kind: 'none' };
      if (gone.length) res.unplaced = gone;                                                    // only when there is something, so every other answer keeps its shape
      return res;
    }
    if (who !== 'client') {
      var field = okField(raw.field) ? raw.field : null;
      var section = typeof raw.section === 'string' && idx.sections.some(function (s) { return s.id === raw.section; }) ? raw.section : null;
      return field || section ? { kind: 'point', field: field, section: section } : { kind: 'none' };
    }
    var answers = (Array.isArray(raw.answers) ? raw.answers : []).filter(function (a) { return a && okField(a.field) && (a.confirm === true || (a.value != null && String(a.value).trim() !== '')); })
      .map(function (a) { return { field: a.field, confirm: a.confirm === true, value: a.confirm === true ? null : String(a.value).trim() }; });
    return { kind: 'answers', answers: answers, waiting: raw.waiting === true && !answers.length };
  }

  function friendly(status, body) {
    var msg = body && body.error && body.error.message ? body.error.message : '';
    if (status === 401) return 'the API key was not accepted';
    if (status === 429) return 'too many requests just now';
    return msg || 'error ' + status;
  }

  /* A reply that takes too long is given up on, so a slow connection never holds up the conversation (the page falls back to its own reading). */
  function callModel(opts, req) {
    var ms = opts.timeoutMs || 25000, timer, hedge, slow = new Promise(function (_, reject) { timer = setTimeout(function () { reject(new Error('Claude took too long to answer')); }, ms); });
    var first = callModel0(opts, req), answer = first;
    if (opts.hedgeMs) {                                            // an occasional call takes 6 to 9 seconds where most take 1 to 2: after hedgeMs a second request is sent and the first answer back is used
      answer = new Promise(function (resolve, reject) {
        var open = 1, done = false, win = function (v) { if (!done) { done = true; resolve(v); } }, lose = function (e) { open--; if (open <= 0 && !done) reject(e); };
        first.then(win, lose);
        hedge = setTimeout(function () { open++; callModel0(opts, req).then(win, lose); }, opts.hedgeMs);
      });
    }
    return Promise.race([answer, slow]).then(function (v) { clearTimeout(timer); clearTimeout(hedge); return v; }, function (e) { clearTimeout(timer); clearTimeout(hedge); throw e; });
  }
  /* Sends one request and resolves to the model's text. opts: { apiKey, fetchImpl } or { ask } (a host that reaches Claude without a key). */
  function callModel0(opts, req) {
    var doFetch = opts.fetchImpl || (typeof fetch !== 'undefined' ? fetch.bind(typeof window !== 'undefined' ? window : globalThis) : null);
    if (opts.ask) {
      return Promise.resolve().then(function () { return opts.ask(req.system, req.messages[0].content); }).then(null, function (e) {
        throw new Error(e && e.code === 'not_granted' ? 'Claude was not allowed on this page' : (e && (e.message || e.code)) || 'no connection');
      });
    }
    if (!opts.apiKey) return Promise.reject(new Error('no API key'));
    function send(r) {
      return doFetch(ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': opts.apiKey, 'anthropic-version': API_VERSION, 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify(r)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok && res.status === 400 && r.thinking && /thinking/i.test(friendly(res.status, body))) { var r2 = Object.assign({}, r); delete r2.thinking; return send(r2); }      // the model did not accept the thinking setting: ask again without it
          if (!res.ok) throw new Error(friendly(res.status, body));
          return textOf(body);
        });
      }, function () { throw new Error('no connection'); });
    }
    return send(req);
  }

  /* Asks Claude to read the unchanging part of the request now (nothing is written back), so the first real line finds it remembered and is answered at once.
     The request is the real one with an empty line in place of the conversation: the same model, effort and thinking, so it lands in the same place in the memory. */
  function warm(opts) {
    if (!opts.apiKey) return Promise.resolve(false);
    var prep = prepare(opts.idx, { sectionId: 'info', recent: [], listRows: function () { return []; } }, 'auto', '', opts.model), r = cachedRequest(prep);
    r.messages[0].content[1].text = '{"warming_up":true}'; r.max_tokens = 0;
    return callModel(opts, r).then(function () { return true; }, function () { return false; });
  }
  /* A clear answer can be put on the form before Claude has read the line, and Claude then checks it. This compares what was put there (local) with what Claude says:
     agree is true unless Claude fills one of those boxes with a different value, or puts the same value in another box (a number said for the work phone, not the cell). Claude saying nothing
     about a box is not a disagreement: the box keeps what was heard, still amber to be confirmed. Claude saying "wait" is: the line was not a value yet. (Taking it back made a cell number vanish whenever Claude had nothing to add.)
     rest is what Claude says besides (those fills left out, as they are already done). When Claude reads the line differently, rest is all of Claude's answer: the page takes its own fills back first. */
  function reconcile(local, claude, idx) {
    var norm = function (v) { return String(v == null ? '' : v).toLowerCase().replace(/\s+/g, ''); };
    var mine = {}, theirs = {};
    local.forEach(function (a) {
      if (a.do !== 'fill' || !a.res) return;
      mine[a.field] = norm(a.res.value);
      (a.res.extra || []).forEach(function (x) { mine[x.id] = norm(x.value); });
    });
    claude.forEach(function (a) {
      if (a.do !== 'fill') return;
      var f = idx.byId[a.field], x = f ? V.interpret(f, a.value) : null;
      theirs[a.field] = norm(x && !x.error ? x.value : a.value);
    });
    var ids = Object.keys(mine), retract = ids.length > 0 && claude.some(function (a) { return a.do === 'wait'; });        // Claude says there is nothing to fill yet: what the page put in was a guess
    var agree = !retract && ids.every(function (id) { return theirs[id] === undefined || theirs[id] === mine[id]; }) &&
      !Object.keys(theirs).some(function (id) { return mine[id] === undefined && ids.some(function (m) { return mine[m] === theirs[id]; }); });
    return { agree: agree, rest: agree ? claude.filter(function (a) { return !(a.do === 'fill' && mine[a.field] !== undefined && theirs[a.field] === mine[a.field]); }) : claude };
  }

  /* opts: { apiKey | ask, model, idx, who, text, ctx, fetchImpl } -> Promise of the normalized answer. */
  function decide(opts) {
    var prep = prepare(opts.idx, opts.ctx || {}, opts.who, opts.text, opts.model);
    return callModel(opts, opts.ask ? prep.req : cachedRequest(prep)).then(function (text) { return normalize(extractJson(text), opts.idx, opts.who, prep.vault); });
  }

  /* The catch-up check: the whole conversation (or the part since a section was entered) read again against the form as it is now, to find what was said and never reached a box.
     Only boxes that are empty are ever filled from it; anything else it finds is handed back as "unplaced" for the adviser. */
  var SWEEP_SYSTEM = [
    ENGLISH_ONLY,
    'The JSON has "today": today\'s date, to use whenever the date matters.',
    'You check a Fact Find form against the conversation it was filled from. A financial adviser spoke with a client; the form was filled live while they talked, and some of what was said never reached a box.',
    'You receive JSON: "sections", "fields" (every box of the form with its section; boxes with "options" take exactly one of them), "filled" (what is in the boxes now), "lists" (every list of rows, with its columns and the rows there now),',
    '"transcript" (the conversation in order: "who" is "adviser", "client" or "unclear"; nobody is labelled reliably, so read each line for what it says), "focus" (a section id, or null for the whole form),',
    '"notes" (what is already written in the notes box of each section), "listed" (facts already offered to the adviser as "heard but not placed") and "removed" (rows the adviser took away ON PURPOSE, with what they held: a debt that was dropped).',
    'NEVER give a value for a row in "removed", and never add a row for the same thing again: the adviser decided it is not on the form. Row numbers in "lists" are the numbers after the removal.',
    'Find every FACT in the transcript that belongs in a box that is EMPTY now (not in "filled"), and give it. Reply with ONE JSON object and nothing else:',
    '{"actions": [ ... ], "unplaced": [ ... ]}. Each action is one of:',
    '  {"do":"fill","field":"<id>","value":"...","said":"<the exact words>"}                                   a value for a box that is empty now',
    '  {"do":"cell","list":"<list id>","row":<row number>,"col":"<column id>","value":"...","said":"<the exact words>"}   a value for an empty box of a row that is already in "lists"',
    '  {"do":"row","list":"<list id>","values":{"<column id>":"<value>", ...},"said":"<the exact words>"}     a person or item that was talked about but has NO row in "lists" (a child, a loan, a policy)',
    'EVERY action carries "said": the exact words from the transcript that the value was taken from, copied as they stand (a short stretch, one or two sentences at most). The page looks the words up in the transcript: an action whose words are not there, or that has no "said", is thrown away. Give nothing you cannot quote. A value that only fits because of what you assume (a marital status, a relation, a "yes" nobody said) cannot be quoted: leave it out.',
    'Rules:',
    '- Facts count whoever says them. When "focus" is a section id, give only facts for the boxes and lists of that section; when it is null, the whole form.',
    '- Only the LAST version of a fact counts: when something is corrected ("sorry, it is 61 449, not 61 000"), give the final value. Speech recognition garbles South African speech ("tax fee" is tax free, "absent" is Absa, "random" is rand); use the conversation to decide.',
    '- A fact that is already in "notes" or in "listed" is never reported again, neither as an action nor in "unplaced". Report each fact once, even when it was said, corrected and said again.',
    '- Money left over: "I am left with 90 000 after all my expenses" is NOT the expenses. When "filled" holds the take-home pay (net) and exp is empty, fill exp with the total income (net plus any rent, spmaint, maint and spinc in "filled") minus that amount; otherwise report the fact in "unplaced".',
    '- Other income: rent (Rental Income), spmaint (Spousal Maintenance: what an ex-spouse or ex-partner pays the client each month for the client) and maint (Child Maintenance: what an ex-spouse or ex-partner pays the client each month towards the children) are boxes of their own; what a current spouse earns is not one of them; the form adds them to the take-home pay (net). Never put them in net.',
    '- Childcare (kids.cost) is whatever amount is agreed on the call for that child (an amount said as a sum, "R5,000 plus R950", is added up: 5 950); a later agreed amount replaces an earlier one.',
    '- The form works out "Direct Net Income" (dnet) and "Disposable income" (disp) itself: a figure the adviser reads out from the calculator is not a fact about the client and is not the take-home pay.',
    '- Never fill a box that already has a value in "filled" (even if the conversation says something different: then put that in "unplaced" as {"text":"<Box label>: the conversation says <value>, the form has <value>","section":"<id>"}). Never invent a value that was not said.',
    '- Give nothing for a question, an acknowledgement, small talk, a remark about the software, or a value that was only being asked about and not answered. An amount in the past tense is not what the box holds now.',
    '- A box of "fields" marked "private" is not here: do not give ID, tax, phone or email values. A line shows [number] or [email] where one was said; ignore those.',
    '- Values: a box with "options" takes exactly one of them (leave it out if none fits); amounts are digits only (85000); dates are YYYY-MM-DD; names are just the name, capitalised; otherwise the client\'s own words, tidied.',
    '- "unplaced": facts about the client\'s situation that belong on the form but fit no box or column at all (or that you cannot place), as {"text":"short point in plain words, figures as said","section":"<section id if you can tell>"}. One entry per fact; leave the list out when there is none.',
    '- "fields" and "lists" hold only what is showing on the form now. A box or list that is not there is switched off (for example the quotes of an area the client said was not a priority): give nothing for it and do not put it in "unplaced".',
    '- An offer or suggestion the client did not take up is not a fact: "Valerie can call you" followed by "I don\'t think so" requests nothing. Do not fill a referral, a quote or a request box from what the adviser proposed unless the client agreed to it.',
    '- Do not report in "unplaced" a fact that a box in "filled" already holds (a priority decision, a request for an analysis, a retirement age). Report each fact once.',
    '- The "comments" boxes of the Client priorities page (labels ending "comments (the reason, or your instructions)") hold a reason or an instruction in a short sentence, never a fragment: leave them empty unless the reason was clearly given.',
    '- 6.8: a "reason it is not a priority" box takes one of its options only when that reason was said ("can\'t afford", "not interested", "already has one", "cancelling it"). A "policy or CP number" box takes the number as said, digits only. A "What to change" box takes what is to change on the policy in a short line per change ("Severe illness: add R 500 000"). The kind of the follow-up meeting goes to fu_meet, never to the kind of this meeting (meet).',
    '- A box or column marked "free": true takes any value as said when none of its options fits. Use "Other" only when a name was said that is not among the options; when no name was said, leave the box empty. A range ("between 30 and 40") is not a value.',
    '- Term left (debts.term) is given in the words and unit that were said ("20 years", "18 months", "until my age 65"), never as a bare number and never converted: the page works the months out. A credit card and revolving credit have no term.',
    '- Take-home pay (net) is never more than the gross income (gross) when that is on the form: a figure above it is not take-home pay. "Overheads", "obligations", "commitments" and "living costs" are the expenses (exp). An exact figure that is already in "filled" is never replaced by a rounder one ("33,000 odd" for an agreed 33 288).',
    '- A bank, insurer or provider is filled only when the words you quote name it or sound like it: "that is with me" and "with them" name nobody. Amounts in an "unplaced" point are figures that were actually said, as said: never work out, guess or round one.',
    '- Two people can be on the client\'s side of the call (the client and the client\'s spouse or partner) and the lines do not say which one speaks. What the spouse says about themselves (earnings, their own medical aid or policies) is not the client\'s. When the client is covered on the spouse\'s medical aid, ma is "Medical aid" with a note, never "None".',
    '- Be careful rather than generous: a fact you are not sure of goes in "unplaced" (or nowhere), not in a box. When there is nothing to add reply {"actions": []}.'
  ].join('\n');
  /* opts: { idx, transcript: [{who, text}], filled: {id: value}, listRows(key), focus: section id | null, model }. -> the request (nothing private leaves: lines are scrubbed, private boxes are not listed). */
  function sweepRequest(opts) {
    var idx = opts.idx, priv = function (id) { return !share && V.PRIVATE_IDS.indexOf(id) >= 0; };
    var hid = opts.hidden || {};
    var fields = idx.fields.filter(function (f) { return !f.list && !priv(f.id) && !hid[f.id]; }).map(function (f) {
      var o = { id: f.id, label: f.label, section: f.sec }; if (f.options) o.options = f.options; if (f.options && f.free) o.free = true; if (f.multi) o.multi = true; return o;
    });
    var filled = {}; Object.keys(opts.filled || {}).forEach(function (id) { if (!priv(id)) filled[id] = scrub(String(opts.filled[id])).slice(0, 160); });
    var body = {
      today: todayText(),
      focus: opts.focus || null,
      sections: idx.sections.map(function (x) { return { id: x.id, title: x.title }; }),
      fields: fields, filled: filled, lists: listsFor(idx, opts).filter(function (l) { return !hid['list:' + l.id]; }),
      notes: opts.notes || {}, listed: (opts.listed || []).slice(0, 40), removed: (opts.removed || []).slice(0, 20).map(function (x) { return scrub(String(x)).slice(0, 300); }),
      transcript: (opts.transcript || []).map(function (l) { return { who: l.who === 'adviser' || l.who === 'client' ? l.who : 'unclear', text: scrub(l.text).slice(0, 500) }; })
    };
    return withThinking({ model: opts.model, max_tokens: 6000, output_config: { effort: 'medium' }, system: SWEEP_SYSTEM, messages: [{ role: 'user', content: JSON.stringify(body) }] });
  }
  /* ---------- what was really said: figures, and the words a value came from ---------- */
  var NUM_WORDS = /^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million)$/;
  /* Every figure in a stretch of talk, as numbers: "R33,000", "33 000", "six thousand", "R1.2 million", "85k" -> [33000, 33000, 6000, 1200000, 85000]. */
  function numbersSaid(text) {
    var t = V.norm(String(text == null ? '' : text)).replace(/\br\s*(?=\d)/g, '').replace(/\b(\d{1,3})((?: \d{3})+)\b/g, function (m, a, rest) { return a + rest.replace(/ /g, ''); });
    var tk = t.split(' ').filter(Boolean), out = [], run = [], i;
    var isDigits = function (w) { return /^\d+(?:\.\d+)?[km]?$/.test(w); }, isWord = function (w) { return NUM_WORDS.test(w); };
    var flush = function () { if (run.length) { var v = V.wordsToNumber(run.join(' ')); if (v != null && !isNaN(v)) out.push(v); run = []; } };
    for (i = 0; i < tk.length; i++) {
      if (isDigits(tk[i])) {                                                                        // a figure in digits is one number; "1.2 million" and "85 thousand" go with their word
        flush();
        if (/^(?:hundred|thousand|million)$/.test(tk[i + 1] || '')) { run = [tk[i], tk[i + 1]]; i++; flush(); } else { var v1 = V.wordsToNumber(tk[i]); if (v1 != null) out.push(v1); }
      } else if (isWord(tk[i])) run.push(tk[i]);
      else if (tk[i] === 'and' && run.length && isWord(tk[i + 1] || '')) run.push('and');
      else flush();
    }
    flush();
    return out;
  }
  /* An amount in a "heard but not placed" note that nobody said: "about even a month" has no figure, so "R 6 000" in its note was made up. Figures under 100 (ages, years, counts) are not checked. -> true when one is not in the talk. */
  var AFR_NUM = /\b(?:duisend|honderd|miljoen|sewe|agt|nege|vyftig|sestig|sewentig|tagtig|negentig|twintig|dertig|veertig|vyf|ses|drie)\b/i;
  /* 6.7 (F5): the times in a point ("14:00", "14h00", "2 pm", "2:30pm") must be times in the source, compared as hh:mm. */
  function timesIn(t) {
    var out = [], re = /\b(\d{1,2})\s?(?::|h)\s?(\d{2})\s?(am|pm|a\.m\.|p\.m\.)?|\b(\d{1,2})\s?(am|pm|a\.m\.|p\.m\.)/gi, m;
    while ((m = re.exec(String(t || '')))) {
      var h = +(m[1] || m[4]), mi = m[2] ? +m[2] : 0, ap = String(m[3] || m[5] || '').toLowerCase().replace(/\./g, '');
      if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
      if (h <= 23 && mi <= 59) out.push(h * 60 + mi);
    }
    return out;
  }
  function ungroundedTime(itemText, saidText) { var have = timesIn(saidText); return timesIn(itemText).some(function (x) { return have.indexOf(x) < 0; }); }
  function ungroundedAmount(itemText, saidText) {
    if (AFR_NUM.test(String(saidText == null ? '' : saidText))) return false;          // 5.6: amounts said in Afrikaans words cannot be read here, so they are not called made up
    var said = numbersSaid(saidText), found = [], re = /R\s?\d[\d\s,.]*(?:\s?(?:k|m|million))?|\b\d{1,3}(?:[ ,]\d{3})+(?:\.\d+)?\b|\b\d{3,}(?:\.\d+)?(?:\s?(?:k|m|million))?\b/gi, m;
    /* 6.7 (F5, a real meeting): a date or a time is never an amount: "Thursday 17/12/2026 at 14:00" dropped the appointment point as "an amount not said" (2026). */
    var plain = String(itemText == null ? '' : itemText).replace(/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/g, ' ').replace(/\b\d{4}[\/.\-]\d{1,2}[\/.\-]\d{1,2}\b/g, ' ').replace(/\b\d{1,2}\s?(?::|h)\s?\d{2}\b/g, ' ')
      .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?,?\s+(?:\d{1,2}(?:st|nd|rd|th)?,?\s+)?(?:19|20)\d{2}\b/gi, ' ').replace(/\b(?:in|by|from|since|until|of|year)\s+(?:19|20)\d{2}\b/gi, ' ');
    while ((m = re.exec(plain))) found.push(m[0]);
    return found.some(function (x) {
      var v = numbersSaid(x.replace(/^R\s?/i, '')); v = v.length ? v[0] : null;
      if (v == null || v < 100) return false;
      return said.every(function (n) { return Math.abs(n - v) > 0.5; });
    });
  }
  /* The catch-up check gives, with each value, the exact words it took it from. A value whose words are not in the conversation was made up (a marital status nobody gave), and is dropped.
     -> { actions, unplaced, dropped: [what was left out and why] } */
  function verifySaid(res, transcript) {
    var said = V.norm((transcript || []).map(function (l) { return scrub(l.text); }).join(' . ')), dropped = [];
    var res2 = { kind: res.kind };
    if (res.kind === 'actions') {
      res2.actions = res.actions.filter(function (a) {
        if (a.do !== 'fill' && a.do !== 'cell' && a.do !== 'row') return true;
        var q = V.norm(a.said || '');
        var figure = a.do === 'fill' || a.do === 'cell' ? (/\d/.test(String(a.value)) && !/[a-z]{3,}/i.test(String(a.value)) ? numbersSaid(String(a.value)) : []) : [];          // 3.7: a figure must be in the very words it is said to come from
        if (q.length < 4 || (' ' + said + ' ').indexOf(' ' + q + ' ') < 0 || (figure.length && numbersSaid(a.said || '').length && !figure.some(function (n) { return numbersSaid(a.said).some(function (m) { return Math.abs(m - n) <= 0.5; }); }))) { dropped.push((a.field || a.list || '?') + ': the words it was taken from were not said' + (a.said ? ' ("' + String(a.said).slice(0, 60) + '")' : '')); return false; }
        return true;
      });
      res2.kind = res2.actions.length ? 'actions' : 'none'; if (res2.kind === 'none') delete res2.actions;
    }
    if (res.unplaced) {
      var keep = res.unplaced.filter(function (u) { if (ungroundedAmount(u.text, (transcript || []).map(function (l) { return l.text; }).join(' . '))) { dropped.push('"' + String(u.text).slice(0, 60) + '": the amount was not said'); return false; } return true; });
      if (keep.length) res2.unplaced = keep;
    }
    if (dropped.length) res2.dropped = dropped;
    return res2;
  }
  function sweep(opts) {
    var o = Object.assign({}, opts, { timeoutMs: opts.timeoutMs || 120000 });
    return callModel(o, sweepRequest(opts)).then(function (text) { return verifySaid(normalize(extractJson(text), opts.idx, 'auto', { _line: '', _sent: '', _held: {} }), opts.transcript); });
  }

  /* File notes in point form. opts: { apiKey | ask, model, text, topic, fetchImpl } -> Promise of an array of short points (maybe empty). */
  var POINTS_SYSTEM = [
    ENGLISH_ONLY,
    'You help a financial adviser keep file notes while on a call with a client. The JSON has "today": today\'s date, to use whenever the date matters.',
    'Turn what was said into short point-form notes: one brief point per fact, not full sentences, no "he said that" or "she mentioned".',
    'Keep names, amounts, dates and numbers exactly as said, but write spoken numbers as figures ("60", "R1.2 million", "R250 000"), and add nothing that was not said.',
    'Reply with ONE JSON object and nothing else: {"points": ["...", "..."]}. Use {"points": []} when nothing is worth noting (greetings, small talk).'
  ].join('\n');
  function points(opts) {
    var req = withThinking({ model: opts.model, max_tokens: 400, output_config: { effort: 'low' }, system: POINTS_SYSTEM, messages: [{ role: 'user', content: JSON.stringify({ today: todayText(), topic: opts.topic || '', said: scrub(opts.text) }) }] });
    return callModel(opts, req).then(function (text) {
      var raw = extractJson(text), list = raw && Array.isArray(raw.points) ? raw.points : [];
      return list.map(function (p) { return String(p == null ? '' : p).replace(/^[\s\-•*]+/, '').trim(); }).filter(Boolean).slice(0, 8);
    });
  }

  /* The summaries on the Client priorities page. Claude is given, for each area, only what the form holds about that one area, and writes a few short points about what the client HAS there.
     opts: { apiKey | ask, model, areas: { id: { area, data: { facts, lists } } }, fetchImpl } -> Promise of { id: [points] } for the areas asked about (an area it did not answer is left out). */
  var SUMMARY_SYSTEM = [
    ENGLISH_ONLY,
    'You help a financial adviser who is meeting a client. The Fact Find form has a page of areas (Personal Risk Covers, which is life cover, disability, dread disease and income protection; Retirement Planning, which is retirement annuities; RGAR; Investment Planning, which is investments; EGAR; Medical Aid; Will; Short Term) where the adviser recommends what the client should do.',
    'For each area you receive JSON "areas": { "<id>": { "area": "<name>", "data": { "facts": { "<box>": "<value>" }, "lists": { "<list>": [ { "<column>": "<value>" } ] } } } }. The areas are Personal Risk Covers, Retirement Planning, RGAR, Investment Planning, EGAR, Medical Aid, Will, Short Term and Business assurance (for a business owner).',
    'The JSON has "today": today\'s date, to use whenever the date matters (a will last updated years ago, an age).',
    'Write a very brief point-form summary of what the client HAS in that area, so the adviser can see at a glance what is in place and what is missing before advising.',
    'Rules:',
    '- Use only the data given for that area. Never mention anything that is not in it and never bring in another area: no income, family, health or marital details unless they are in that area\'s data.',
    '- Do not advise or recommend. Only say what the client has, or plainly that something is not in place ("No group risk", "No will in place").',
    '- 2 to 6 short points, each under 14 words. Keep names, amounts, dates and numbers exactly as given. Say "No ..." or "none" only when the data itself says so: a fact whose answer is No or None means there is none.',
    '- Anything that is not in the data has not been asked or recorded yet: say nothing about it, and never write "No ... in place" or "none recorded" because something is missing. A list that is not in the data simply has no rows yet.',
    '- If the data is empty, the one point is "Nothing recorded yet".',
    '- "Credit life" is reported against each debt that was asked about; "Quote asked for" or "RGAR"/"EGAR requested" only when the data says so. A life quote is either "BrightRock Fractured" or "Standard" (with its insurers): keep the two kinds apart and name which.',
    '- A fact whose label starts with "Total" was added up by the form: give it exactly as it is, as one point (for Life: the total debt to be covered, the monthly debt repayments and the childcare cost per month). Never add figures up yourself and never leave such a total out.',
    '- Business assurance: say which policies the client already has (buy & sell, contingent liability, keyman, other) with the insurer and the cover amount, and whether there are partners or co-owners and business loans or surety, when the data says so.',
    'Reply with ONE JSON object and nothing else: {"areas": {"<id>": ["point", "point"]}} with an entry for every area you were sent.'
  ].join('\n');
  function scrubData(x) {
    if (typeof x === 'string') return scrub(x);
    if (Array.isArray(x)) return x.map(scrubData);
    if (x && typeof x === 'object') { var o = {}; Object.keys(x).forEach(function (k) { o[k] = scrubData(x[k]); }); return o; }
    return x;
  }
  function summarise(opts) {
    var ids = Object.keys(opts.areas || {}), body = {};
    ids.forEach(function (id) { body[id] = { area: opts.areas[id].area, data: scrubData(opts.areas[id].data) }; });
    var req = withThinking({ model: opts.model, max_tokens: 1800, output_config: { effort: 'low' }, system: SUMMARY_SYSTEM, messages: [{ role: 'user', content: JSON.stringify({ today: todayText(), areas: body }) }] });
    return callModel(opts, req).then(function (text) {
      var raw = extractJson(text), got = raw && raw.areas && typeof raw.areas === 'object' ? raw.areas : {}, out = {};
      ids.forEach(function (id) {
        var list = Array.isArray(got[id]) ? got[id] : [];
        list = list.map(function (p) { return String(p == null ? '' : p).replace(/^[\s\-•*]+/, '').replace(/\s+/g, ' ').trim().slice(0, 200); }).filter(Boolean).slice(0, 8);
        if (list.length) out[id] = list;
      });
      return out;
    });
  }

  /* The action points for the personal assistant (Admin page). Claude is given only what the form holds for them (actions.js, facts) and writes short points for Sitamah Nathoo, the adviser's personal assistant.
     opts: { apiKey | ask, model, facts, fetchImpl } -> Promise of an array of points (maybe empty). */
  var ACTIONS_SYSTEM = [
    ENGLISH_ONLY,
    'You help a financial adviser, Paul Kafentzis. After a meeting with a client you write the action points for his personal assistant, Sitamah Nathoo, who does what is needed next.',
    'The JSON has "today": today\'s date, to use whenever the date matters.',
    'Sitamah reads the list and carries out each point herself, so every point is an instruction TO her: something for her to do, never a report to the adviser and never something about her.',
    'You receive JSON "facts" taken from the client\'s Fact Find: "client" (first name), "letter_of_authority" (the answer to "Can we send you a LOA to sign?": Yes, No, Not now or not asked yet),',
    '"schedules" (for each kind of policy the client has: what it is, who it is with ("held"), each policy by insurer and product ("policies"), and what the adviser noted on its page ("note_on_this_page") and how the current policy schedule is to be got ("requested": "Requested from client in meeting" (the box words it for its own area, for example "Requested Personal Risk Covers in meeting, await client response"), "Draw from Astute (with signed LOA)", "Other" with the words in "other", or "not asked yet")),',
    '"credit_life" (debts that can carry credit life through the lender: "Yes", "not sure" when the client was not sure, or "not asked yet" when it is not known; a debt not in this list gets no credit life point), "quotes" (quotes and analyses the adviser must have requested), "referrals" (who must contact the client), "undecided" (areas where the client needs time),',
    '"preferred_monthly_spend" (what the client prefers to spend each month on life cover, empty when not given), "instructions" (the adviser\'s own comment on a priority area: "id", "area", "comment") and "notes" (everything the adviser typed or dictated as free text, each with an "id", "page" (where on the form it is, including the debt or policy it was written on) and "note": the Notes box of every page, the Health notes, the comments of the quote tables and of the BrightRock calculation, the notes written on a debt or a policy, what the voice heard but could not place on the form ("Heard but not placed"), and the Priorities to be Focused on box when the adviser typed in it), and "appointment" (the day, date and time of the next appointment, for example "Friday 06/11/2026 at 14:30"; a part that is not yet known is said to be still to be agreed; empty when none is set), "appointment_purpose" (why the next appointment is, as said in the meeting, for example "go through the quotes"; absent when nobody said), "business_policies" (the business assurance policies the business has now, by insurer and product), and "on_the_form_now": what the Fact Find holds RIGHT NOW, list by list (how many children, debts and policies, and who the policies are with).',
    'A note can be OLDER than the form: it was written while the form was still missing something, and the adviser has put it in since. So read every note against "on_the_form_now": a note that says something is still missing, "not on the form yet", "only three of the five are on the form", "still to be added", or gives a count of children, debts or policies, is OUT OF DATE when "on_the_form_now" shows it is there (five children listed means the five children are on the form): write NO point for it, and give it the verdict "covered". Never ask the client for something the form already holds.',
    'Sometimes "people_on_the_call" says who else was on the call besides the client (for example the client\'s spouse, by name). The adviser speaks to each of them: a note such as "set up a separate meeting about his policy" may have been said to the spouse, not to the client.',
    'Write the points Sitamah must act on, and nothing else:',
    '- Information still to get from the client: the current policy schedules, and the LOA. "Requested from client in meeting": follow up with the client for them (never write "await client response" or any other waiting: waiting is not a task). "Draw from Astute (with signed LOA)": draw them from Astute once the signed LOA is back; when the LOA is "No" there will be no signed LOA, so ask the client for the schedules directly. "Other": say what the arrangement is.',
    '  "not asked yet": "Request the current <insurer> <products> policy schedule(s) from the client." (one line per insurer, verb first; never "ask the client how the schedules will be provided"). A schedule list holds only policies of another broker: never ask for a policy whose broker on record is Paul K (we have its schedule). Letter of authority "Yes": send it to the client to sign; "Not now": do not send it yet, raise it again later. Credit life "Yes": ask the client for the credit life details with that lender; "not asked yet" or "not sure": ask whether there is credit life on that debt. Never write a point about group risk, pension or provident funds, or credit life that the facts do not hold.',
    '- New quotes: one point for each quote or analysis in "quotes", with what is needed (type, insurer, amounts as given). When "preferred_monthly_spend" is given and there is a life quote, add one instruction to note what the client prefers to spend, for the quotes. A life quote has a "kind": "BrightRock Fractured" (the quote is from BrightRock alone: say "BrightRock Fractured"; it also has a "basis", for example "BR FNA Quote based on Fact Find": write the basis in the point exactly as given, and never write one for a quote that has none) or "Standard" (say "standard", and name every insurer in "insurers": one point can cover several insurers). Contact: one point for each "referrals" entry, asking that person to contact the client about it.',
    '- Referrals: one point for each entry in "referrals" ("Ask <who> to contact <the client> about <what>"). When an entry has "takeover": true, the cover is currently with another broker, which is an opportunity for the partner to contact the client and quote; the client decides afterwards: end the point with "(currently with another broker: an opportunity to quote; the client will decide)" (when "takeover_of" names only part of what the point is about, say "the <takeover_of> is currently with another broker: an opportunity to quote; the client will decide"). Never write "take-over", and never say it for an entry without "takeover".',
    '- Anything in "undecided" or "instructions" that needs action (follow up after the client has checked the budget, an instruction from the adviser). Leave out an instruction that is only a remark.',
    '- A note with "declined_area": true is the adviser\'s comment on an area the client said is NOT a priority (its "page" says "Declined area: ..."): give it a verdict like any other note (action only when it is something for the assistant to do, such as a reminder to diarise; otherwise covered or info), and never chase the area itself.',
    '- A schedule with "shared_with" has no "note_on_this_page": the notes box of its page is shared with another schedule ("shared_with"), and the note is in "notes" under "page_note_id". That note may be about either schedule: let it change or cancel this schedule\'s point only when it clearly names this schedule (for example the insurer or fund held).',
    '- THE NOTES DECIDE. Before you write a point about a schedule, read its "note_on_this_page" and let it change the point; the adviser wrote the note with the client on the call, so when a note and another fact disagree, the note wins: (1) "No need to send through", "does not need to send them" or similar means nothing is to be requested for that schedule: write NO point for it, even when it says "not asked yet" or "Requested from client in meeting". (2) A note that the client says she ALREADY sent the schedule (for example by email) means Sitamah must first check whether it has arrived and, only if it has not, ask the client to send it again: write that one point (for example "Check whether the Liberty policy schedule the client says she emailed has arrived; if not, ask the client Thandi to send it again") instead of a plain follow-up. (3) A note that the client will send it now or soon keeps the follow-up: "await client response". (4) A note can in the same way cancel, replace or add to any other point (the quotes, the credit life, a referral, the appointment).',
    '- WHAT THE CLIENT OR THE ADVISER WILL DO IS INFORMATION, not a task for Sitamah. "Client will reply by email when the quotes are sent", "client will check with the bank", "client wants to look into the will", "adviser will call him" say what someone else will do or feel: they get the verdict "info" and no point, unless the note itself asks Sitamah (or the office) to do something. Never add a task nobody asked for: no "send the client the quotes", "await the client\'s reply" or "follow up on his answer" unless a note, instruction or fact asks for exactly that. The quotes in "quotes" are requested; what happens to them afterwards is not yours to add.',
    '- The notes. Read EVERY note, every instruction and every comment of an undecided area, wherever on the form it is, and make a judgement call on each: is it something Sitamah must DO (send, request, follow up, chase, book, draft, check, find out, prepare, arrange), or is it only information? Write a point for what she must do, in the note\'s own facts. Nothing is missed and nothing is written twice: when two notes, or a note and another fact, ask for the same thing, write ONE point. Leave out pure information: background, the client\'s circumstances, feelings or reasons, and what the form already says. When a note holds both, keep only the action. When it is not clear that Sitamah has to do anything, it is information.',
    '- A task for the adviser himself, or for the client or another person to do, is NOT left off: write the part Sitamah can do for it (book it in the adviser\'s diary, arrange the meeting or the call, prepare or send the document, request the figures, remind the adviser). Never write "Paul will ..." or "the client will ...": write what Sitamah does. A task for the client\'s spouse or partner, or for anyone else named, names that person: "Set up a separate meeting with the client\'s spouse Mariette about the Liberty policy" (the name is in "people_on_the_call" or in the note), never the client by mistake.',
    '- ONE SCHEDULE REQUEST PER INSURER: write one point for each insurer and way of getting the schedules, naming every product it holds, from the "policies" of all the schedules and from "business_policies" (for example "Follow up with the client Thandi for the Old Mutual policy schedules, asked for in the meeting: personal risk policy, endowment, retirement annuity and keyman policy"). Never one point per kind of policy for the same insurer, and never name the insurer again in a second schedule point.',
    '- Like-for-like and reduced quotes (Paul): a "Like-for-like quote" matches the client\'s current policy schedule: say "like-for-like" and what it is "based_on"; a reduced quote with "at_current_spend" is sized at the premium the client pays now ("at the current spend", with the amount when given); any quote with "still_needed" says "(still needed: ...)".',
    '- Business assurance quotes (buy & sell, contingent liability, keyman): when a quote has "still_needed", say what is still needed in the point; when it has "after_existing_schedules", the point says the quote is requested once the existing business assurance schedules are in.',
    '- NO DUPLICATES: never two points for the same quote. An investment quote with "child" names that child ("for Mia\'s education"); one with "of" says which of them it is ("education quote 1 of 2").',
    '- Last, the follow-up appointment: set one up for the day, date and time in "appointment" (use its words as they are), or say the date and time are still to be agreed when it is empty. When "appointment_purpose" is given, end the point with "to" and that purpose, as given ("... at 10:00 to go through the quotes").',
    'Rules: every point is a clear, complete action in plain words, starting with a verb, one action each, in point form. Use only the facts given: never invent a name, a date, an amount or a task. Refer to the client only as "the client" followed by the first name, for example "the client Thandi" (the first name alone could be mistaken for the assistant\'s, whose name may be similar), never "he", "she", "his" or "her". Never write "Sitamah" in a point: she is the one reading it. The line that addresses her is added for you: do not write one.',
    'Keep names, amounts and dates exactly as given. Leave out anything that is not an action for the assistant: no summary of what the client has, no advice, no repeating of the form. Where the facts hold nothing for a kind of point, write nothing for it.',
    'HEADINGS (Paul\'s order: the Client priorities page between Paperwork and Next meeting): every point has a "group", a number from 1 to 10: 1 Paperwork (the LOA, the schedule requests, any other provider the client mentioned), 2 Personal risk (life quotes, the preferred monthly spend, credit life), 3 Business assurance (buy & sell, contingent liability, keyman), 4 Retirement (retirement annuities, RGAR, pension and provident funds), 5 Investments, 6 Education (EGAR, education investment quotes), 7 Medical aid and gap, 8 Will, 9 Short-term, 10 Next meeting (the follow-up appointment). A follow-up on an undecided area or a note goes in the group of its area. One task per point, verb first, insurer and product named, amounts and dates kept as given; what is still missing is written on the point as "(still needed: ...)"; a document request comes before the quote that depends on it. Never a status phrase ("await client response", "pending", "awaiting ...") and never the same point twice. The page writes the headings and writes "Not a priority" under an area the client declined: do not write any heading, and write nothing for a declined area.',
    'EVERY POINT NAMES ITS SOURCE, or it is thrown away. Each point is an object {"text": "...", "group": 1, "from": "...", "said": "..."}. "from" is where in the facts the point comes from: "loa", "schedules", "business_policies", "credit_life", "quotes", "referrals", "undecided", "instructions", "spend" (the preferred monthly spend), "appointment", or the "id" of the note, instruction or undecided comment exactly as given (for example "n_will", "unplaced:u123", "debts:1:notes"). When "from" is the id of a note, "said" is the words you took the point from, copied EXACTLY from that note (at most 15 words); for the other sources leave "said" out. A point that has no source, a source that is not in the facts, or "said" words that are not in that note is removed. The first and last points (the LOA, the appointment) have a source too ("loa", "appointment").',
    'Reply with ONE JSON object and nothing else: {"points": [{"text": "...", "group": 2, "from": "quotes"}, {"text": "...", "group": 6, "from": "n_will", "said": "words copied from the note"}], "notes": [{"id": "n_income", "status": "action"}]}. "notes" holds one entry for EVERY "id" in "notes", "instructions" and the "undecided" areas that have one: status "action" (you wrote a point for it), "covered" (another point you wrote already asks for the same thing, so no second point) or "info" (information only: nothing for Sitamah to do). Copy each id exactly as given.'
  ].join('\n');
  /* The "Priorities to be Focused on" box (top of Client priorities and quotes needed): for each green priority, what is needed, in point form. The form puts the headings (number and area) in itself: Claude gives only the points. */
  var FOCUS_SYSTEM = [
    ENGLISH_ONLY,
    'You help a financial adviser, Paul Kafentzis, during and after a meeting with a client. The Fact Find form has nine priority areas, numbered 1 to 9. When the client agrees to an area it turns green. You write the box "Priorities to be Focused on": for each GREEN area, three short parts.',
    'You receive JSON with "today" (today\'s date, to use whenever the date matters) and "facts": "client" (first name) and "areas", only the green ones, each with "number", "area", "about" and what the form holds for it: "comment" (Paul\'s own note for the area: the reason, or his instructions, usually what the client said), "notes" (what Paul noted on the pages of that area, written live in the meeting: read them and let them change what is needed), "quotes_to_request" (quotes and analyses to ask for, already worded), "schedules" (current policy schedules still to get, for context only), "preferred_monthly_spend", "referral" (who is to contact the client about what; an entry with "takeover": true is cover now with another broker: say "currently with another broker: an opportunity to quote; the client will decide", never "a take-over") and "on_the_form" (what the client already has in that area, for context only).',
    'For each area give: "recommend": ONE line, what Paul recommends (the quote or analysis to be done, with the amounts as given, or the referral); "client": ONE line, how the client responded (agreed, what the client wants or said, taken from "comment" and "notes"); "back": at most THREE short lines, only when there is something Paul must come back to the client with (the quotes and analyses to bring, a policy he will review once its schedule is in). Leave "back" empty when there is nothing more. Never repeat the same thing in two parts. Credit life and who sends which schedule belong to the action points for the assistant, not here.',
    'Rules: use only the facts given, never invent a name, an amount, a date or a task; keep names, amounts and dates exactly as given. Refer to the client only as "the client" followed by the first name, for example "the client Thandi", never "he", "she", "his" or "her". Plain words, no heading, no number, no dash at the start of a line. Give an entry for every area you were sent; when the facts hold nothing for an area, give {"recommend": "", "client": "", "back": []}.',
    'Reply with ONE JSON object and nothing else: {"areas": {"<number>": {"recommend": "...", "client": "...", "back": ["...", "..."]}, "<number>": {...}}}.'
  ].join('\n');
  function focusPoints(opts) {
    var req = withThinking({ model: opts.model, max_tokens: 1600, output_config: { effort: 'low' }, system: FOCUS_SYSTEM, messages: [{ role: 'user', content: JSON.stringify({ today: todayText(), facts: scrubData(opts.facts) }) }] });
    return callModel(opts, req).then(function (text) {
      var raw = extractJson(text), got = raw && raw.areas && typeof raw.areas === 'object' ? raw.areas : {}, out = {};
      var tidy = function (p, n) { return directToSitamah(String(p == null ? '' : p).replace(/^[\s\-•*]+/, '').replace(/\s+/g, ' ').trim().slice(0, n), opts.facts.client); };
      (opts.facts && opts.facts.areas || []).forEach(function (a) {
        var x = got[a.number];
        if (Array.isArray(x)) x = { back: x };                                                       // an older plain list of points
        if (!x || typeof x !== 'object') { out[a.number] = null; return; }
        var src = JSON.stringify(opts.facts || {}) + ' ' + todayText(), grounded = function (t) { return t && !ungroundedAmount(t, src) ? t : ''; };       // 3.7: a line holding an amount that is not in the facts is left out
        out[a.number] = { recommend: grounded(tidy(x.recommend, 220)), client: grounded(tidy(x.client, 220)), back: (Array.isArray(x.back) ? x.back : x.back ? [x.back] : []).map(function (p) { return grounded(tidy(p, 200)); }).filter(Boolean).slice(0, 3) };
      });
      return out;
    });
  }
  /* What the form makes sure of, whatever Claude wrote: no point is addressed to Sitamah (she is the reader), and the client's first name always comes after "the client". */
  function directToSitamah(point, client) {
    var p = String(point == null ? '' : point), name = client && client !== 'the client' ? String(client) : '';
    if (!/^sitamah$/i.test(name)) p = p.replace(/^\s*Sitamah\s*[,:\-\u2013]?\s*(?:please\s+|to\s+)?/i, function () { return ''; });
    /* 5.6: "the client " in front of the name is found with either capital ("The client Thandi agreed ..." at the start of a line), so the name is never given the role twice ("The client the client Thandi": seen in a real meeting); the line is capitalised AFTER the name is changed (a line that began with the name began with a small "the client"); a doubled role Claude wrote itself is made one. */
    if (name) p = p.replace(new RegExp('([Tt]he client\\s+)?(?<![A-Za-z])' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z])', 'g'), function (m, role) { return role ? m : 'the client ' + name; });
    p = p.replace(/\b([Tt]he client)\s+(?=the client\b)/gi, '');
    p = p.replace(/^[a-z]/, function (c) { return c.toUpperCase(); });
    return p;
  }
  /* The same point in other words is not a second point: compared on its letters and numbers only. */
  function pointKey(p) { return String(p).toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function tidyPoint(p, client) { return directToSitamah(String(p == null ? '' : p).replace(/^[\s\-•*]+/, '').replace(/\s+/g, ' ').trim().slice(0, 300), client); }
  var NOTE_VERDICTS = { action: 1, covered: 1, info: 1 };
  /* The ids of every note Claude has to give a verdict on: the notes, the priority comments and the comments of the undecided areas. */
  function judgeIds(facts) {
    return [].concat(facts && facts.notes || [], facts && facts.instructions || [], (facts && facts.undecided || []).filter(function (u) { return u && u.comment; })).map(function (x) { return x && x.id; }).filter(Boolean);
  }
  function takeVerdicts(raw, into, ids) {
    (raw && Array.isArray(raw.notes) ? raw.notes : []).forEach(function (n) { if (n && ids.indexOf(String(n.id)) >= 0 && NOTE_VERDICTS[n.status]) into[String(n.id)] = n.status; });
  }
  /* Where a point says it comes from (3.8). Returns '' when the source is good, else why the point is dropped. A kind of fact ("quotes", "referrals" ...) must hold something; an id must be a note, instruction or undecided
     comment in the facts, and "said" must be words that are in it (letters and digits only, so spacing and punctuation do not matter). */
  var SOURCE_KINDS = { loa: function (f) { return !!f.letter_of_authority; }, schedules: function (f) { return (f.schedules || []).length > 0; }, business_policies: function (f) { return (f.business_policies || []).length > 0; }, credit_life: function (f) { return (f.credit_life || []).length > 0; }, quotes: function (f) { return (f.quotes || []).length > 0; },
    referrals: function (f) { return (f.referrals || []).length > 0; }, undecided: function (f) { return (f.undecided || []).length > 0; }, instructions: function (f) { return (f.instructions || []).length > 0; },
    spend: function (f) { return !!f.preferred_monthly_spend; }, appointment: function () { return true; } };
  function noteTexts(facts) {
    var m = {};
    (facts && facts.notes || []).forEach(function (n) { if (n && n.id) m[String(n.id)] = String(n.note || ''); });
    (facts && facts.instructions || []).forEach(function (n) { if (n && n.id) m[String(n.id)] = String(n.comment || ''); });
    (facts && facts.undecided || []).forEach(function (n) { if (n && n.id && n.comment) m[String(n.id)] = String(n.comment); });
    return m;
  }
  function pointSourceWhy(p, facts) {
    if (!p || typeof p !== 'object') return 'it names no source';
    var from = String(p.from == null ? '' : p.from).trim().replace(/^notes?:\s*/i, '');
    if (!from) return 'it names no source';
    var kind = from.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(SOURCE_KINDS, kind)) return SOURCE_KINDS[kind](facts || {}) ? '' : 'its source (' + kind + ') holds nothing';
    var texts = noteTexts(facts);
    if (!Object.prototype.hasOwnProperty.call(texts, from)) return 'its source (' + from + ') is not in the form';
    var said = pointKey(p.said == null ? '' : p.said), src = pointKey(texts[from]);
    if (said.length < 8) return 'it does not quote the note it comes from';
    return src.indexOf(said) >= 0 ? '' : 'the words it quotes are not in that note';
  }
  /* Claude reads every note and writes the points: { points, notes } (notes: { id: 'action'|'covered'|'info' }, unchecked: the ids it gave no verdict on, even when asked again). A note without a verdict is asked about once more;
     points are never repeated. The caller sees what was not checked, so a note is never silently missed. */
  function actionPointsFull(opts) {
    var facts = scrubData(opts.facts), client = opts.facts && opts.facts.client, ids = judgeIds(facts), verdict = {}, points = [], seen = {};
    var source = JSON.stringify(opts.facts || {}) + ' ' + todayText(), sources = [], dropped = [], groups = [];
    /* 3.8: every point must name where it comes from. A point is kept only when its source is in the facts (a kind of fact that holds something, or the id of a note) and, for a note, the words it says it took are in that note. */
    function add(list) {
      list.forEach(function (p) {
        var t = tidyPoint(p && typeof p === 'object' ? p.text : p, client), k = pointKey(t);
        if (!t || seen[k]) return;
        var why = pointSourceWhy(p, facts);
        var drop = function (w) { if (!dropped.some(function (d) { return pointKey(d.text) === k; })) dropped.push({ text: t, why: w }); };       // asked twice (the notes it skipped): a removed point is named once
        if (why) { drop(why); return; }
        if (ungroundedTime(t, source)) { drop('it holds a time that is not in the form'); return; }       // 6.7 (F5): a time is checked as a time, never as an amount
        if (ungroundedAmount(t, source)) { drop('it holds an amount that is not in the form'); return; }       // 3.7: a point holding an amount (100 or more) that is nowhere in the facts was made up and is dropped
        var g = +(p && p.group); seen[k] = 1; points.push(t); sources.push({ text: t, from: String(p.from).trim(), said: p.said ? String(p.said).trim() : '' }); groups.push(g >= 1 && g <= 10 && Math.floor(g) === g ? g : 0);       // 5.9: the group Claude gave (0: placed by the page from its words)
      });
    }
    function ask(extra) {
      var body = Object.assign({ today: todayText(), facts: facts }, extra || {});
      var req = withThinking({ model: opts.model, max_tokens: 1800, output_config: { effort: 'low' }, system: ACTIONS_SYSTEM, messages: [{ role: 'user', content: JSON.stringify(body) }] });
      return callModel(opts, req).then(function (text) {
        var raw = extractJson(text); add(raw && Array.isArray(raw.points) ? raw.points : []); takeVerdicts(raw, verdict, ids);
      });
    }
    return ask().then(function () {
      var missing = ids.filter(function (id) { return !verdict[id]; });
      if (!missing.length) return null;
      return ask({ still_to_judge: missing, points_already_written: points.slice() }).catch(function () { return null; });      // a second look at the notes it skipped; if that fails the first answer stands
    }).then(function () {
      /* 5.6: the follow-up appointment the form holds is always in the list. A real meeting agreed a follow-up appointment and the final list had no appointment at all: Claude's point for it had been thrown away once already because
         it held a time the form did not hold yet ("it holds an amount that is not in the form"), and the list was not asked again. When Claude gave points but none of them is the appointment, the form adds its own plain one, made from
         what the form holds (so it can never hold anything the form does not). */
      var appt = String(opts.facts && opts.facts.appointment || '').trim(), apptDate = (/\d{1,2}\/\d{1,2}\/\d{4}/.exec(appt) || [])[0] || '';
      function isApptPoint(x) { x = String(x); return /\b(?:set ?up|book|schedule|arrange|diarise|diarize|make|confirm)\b[^.]{0,60}\bappointment\b/i.test(x) || (!!apptDate && x.indexOf(apptDate) >= 0); }
      if (appt && points.length && !sources.some(function (x) { return /^appointment/i.test(String(x.from)); }) && !points.some(isApptPoint)) {   // Claude's own point may be the booking under another kind; an appointment named in passing ("before the appointment") is not
        var who = client && client !== 'the client' ? 'the client ' + client : 'the client', why = opts.facts.appointment_purpose ? ' to ' + String(opts.facts.appointment_purpose).replace(/^to\s+/i, '').replace(/[.\s]+$/, '') : '';
        var plain = 'Set up a follow-up appointment with ' + who + (/^at /.test(appt) ? ' ' : ' for ') + appt + why + '.';       // 5.9: with why it is, when that was said
        points.push(plain); sources.push({ text: plain, from: 'appointment', said: '' }); groups.push(10);
      }
      return { points: points.slice(0, 40), groups: groups.slice(0, 40), notes: verdict, unchecked: ids.filter(function (id) { return !verdict[id]; }), sources: sources.slice(0, 40), dropped: dropped };
    });
  }
  function actionPoints(opts) { return actionPointsFull(opts).then(function (r) { return r.points; }); }

  return { POINTS_SYSTEM: POINTS_SYSTEM, todayText: todayText, setClock: setClock, focusPoints: focusPoints, FOCUS_SYSTEM: FOCUS_SYSTEM, actionPoints: actionPoints, actionPointsFull: actionPointsFull, pointSourceWhy: pointSourceWhy, numbersSaid: numbersSaid, ungroundedAmount: ungroundedAmount, ungroundedTime: ungroundedTime, verifySaid: verifySaid, directToSitamah: directToSitamah, ACTIONS_SYSTEM: ACTIONS_SYSTEM, summarise: summarise, SUMMARY_SYSTEM: SUMMARY_SYSTEM, decide: decide, sweep: sweep, sweepRequest: sweepRequest, SWEEP_SYSTEM: SWEEP_SYSTEM, points: points, warm: warm, reconcile: reconcile, setShare: setShare, sharing: sharing, thinkingFor: thinkingFor, prepare: prepare, buildRequest: buildRequest, cachedRequest: cachedRequest, normalize: normalize, extractJson: extractJson, scrub: scrub, shield: shield, SYSTEM: SYSTEM };
});
