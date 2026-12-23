'use strict';

const promptModes = [
  ['guide', '逐步启发'],
  ['full', '完整解析'],
  ['review', '评阅我的思路']
];
let promptPassageId = '';

function promptIndex() {
  const choices = bank.map(p => [p.id, label(p) + ' · ' + p.title]);
  const selected = byId.get(promptPassageId) || bank[0];
  return '<section class="panel separate"><div class="head"><h2>语法填空提示词</h2></div>' +
    '<div class="section promptIndex"><label class="label" for="promptPassage">选择真题篇目</label>' +
    select('promptPassage', choices, selected.id, '选择真题篇目') +
    '<p class="historyNote">选择一个原空或整篇短文，生成带有原文和个人作答的提问词。</p>' +
    '<div class="actions">' + button('startPrompt', '生成提示词', 'primary') +
    button('practicePromptPassage', '进入单篇练习') + '</div></div></section>';
}

function ask(p, target) {
  promptPassageId = p.id;
  const targets = [['all', '整篇短文'], ...p.blanks.map(b => [String(b.n), '第 ' + b.n + ' 空'])];
  showDialog('<h2 id="askTitle">生成语法填空提示词</h2><p class="muted">' +
    esc(label(p)) + ' · ' + esc(p.title) + '</p>' +
    '<div class="promptOptions"><label>提问范围' +
    select('askTarget', targets, String(target), '提问范围') + '</label><label>讲解方式' +
    select('askMode', promptModes, 'guide', '讲解方式') + '</label></div>' +
    '<label class="label" for="askText">我的疑问（选填）</label>' +
    '<textarea id="askText" rows="2" placeholder="例如：我怎样判断这里需要谓语还是非谓语？"></textarea>' +
    '<div id="reasonField" hidden><label class="label" for="askReason">我的判断过程</label>' +
    '<textarea id="askReason" rows="2" placeholder="写下你找出的主语、线索和判断步骤。"></textarea></div>' +
    '<details class="promptDetails"><summary>预览提示词全文</summary>' +
    '<textarea id="promptPreview" aria-label="提示词全文" readonly rows="8"></textarea></details>' +
    '<div class="actions">' + button('copyPrompt', '复制提示词', 'primary') +
    button('txtPrompt', '下载 TXT') + button('chatPrompt', '打开 ChatGPT（联网）') +
    '</div><p class="historyNote" id="copyNote" role="status" aria-live="polite"></p>');
  if (target !== 'all') rememberPrompt(p, [String(target)]);
  refreshAsk();
}

function rememberPrompt(p, numbers) {
  if (numbers.every(n => state.help[p.id]?.[n])) return;
  change(s => {
    const seen = s.help[p.id] ??= {};
    for (const n of numbers) seen[n] = true;
  });
}

function promptText(p, target, mode, doubt, reasoning) {
  const blanks = target === 'all' ? p.blanks : p.blanks.filter(b => String(b.n) === target);
  const scope = target === 'all' ? '整篇短文' : '第 ' + target + ' 空';
  const values = blankValueData(p).values;
  const attempts = blanks.flatMap(b => {
    const answer = String(values[b.n] ?? '').trim();
    return answer ? [b.n + '. ' + answer] : [];
  });
  const lines = [
    '你是我的高中英语老师，请用中文讲解高考语法填空，引用英文原句作为依据。',
    '',
    '篇目：' + label(p) + ' · ' + p.title,
    '提问范围：' + scope,
    '【题目原文】',
    blankText(p),
    '',
    '【我的尝试】',
    '已填答案：' + (attempts.join('；') || '尚未填写')
  ];
  if (state.blocks[p.id]) lines.push('标记的卡点：' + state.blocks[p.id]);
  if (doubt) lines.push('我的疑问：' + doubt);
  lines.push('', '【讲解要求】');
  if (target !== 'all') lines.push('只讲第 ' + target + ' 空，其余空仅作上下文。');
  if (mode === 'guide') {
    lines.push('请先引用一处上下文线索，只问我一个能帮助判断句子成分或词形的问题。等我回答后再提示，暂时保留参考答案。后续结合我的回应，解释判断所用的语法原理和适用条件。');
  } else if (mode === 'full') {
    lines.push('请逐空说明参考答案、相关句意和决定词形或虚词选择的语法线索。若有多个可接受答案，说明各自的使用条件。最后给一道考查相同知识点的迁移题。');
    lines.push('', '【本站参考答案与解析，供核对】');
    for (const b of blanks) lines.push(b.n + '. ' + b.answers.join(' / ') + '　' + (b.explanation || b.topic));
  } else {
    lines.push('我写的判断过程：' + (reasoning || '尚未填写。请先问我依据哪一处线索作出判断。'));
    lines.push('结合我的作答和推理，核对句子主干、空格所需成分和最后的词形。指出第一步有依据或需要修正的判断，引用对应的原文线索，再给一个能检验这一步的追问。');
  }
  if (p.source) lines.push('', '题目出处：' + p.source);
  return lines.join('\n');
}

function refreshAsk() {
  const preview = $('#promptPreview');
  if (!preview) return;
  const mode = $('#askMode').value;
  $('#reasonField').hidden = mode !== 'review';
  preview.value = promptText(byId.get(promptPassageId), $('#askTarget').value, mode,
    $('#askText').value.trim(), $('#askReason').value.trim());
  $('#copyNote').textContent = '';
}

function selectPrompt(message) {
  const preview = $('#promptPreview');
  preview.closest('details').open = true;
  preview.focus();
  preview.select();
  $('#copyNote').textContent = message;
}

async function copyPrompt(text) {
  try {
    await navigator.clipboard.writeText(text);
    $('#copyNote').textContent = '已复制完整提示词。';
    return true;
  } catch {
    selectPrompt('已选中全文，可按 Ctrl+C、⌘C 或长按复制。');
    return false;
  }
}

function downloadPrompt(text, p, target, mode) {
  const title = [label(p), target === 'all' ? '整篇' : '第' + target + '空',
    promptModes.find(([id]) => id === mode)[1]].join('-');
  const blob = new Blob(['\ufeff', text], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '英语提问-' + title.replace(/[\\/:*?"<>|]/g, '-') + '.txt';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  $('#copyNote').textContent = '已请求下载 ' + a.download;
}

async function sendPrompt(text) {
  const url = 'https://chatgpt.com/?q=' + encodeURIComponent(text);
  if (url.length < 7200) {
    window.open(url, '_blank', 'noopener');
    return;
  }
  const copied = await copyPrompt(text);
  const note = $('#copyNote');
  if (copied) note.textContent = '全文已复制，打开 ChatGPT 后粘贴。';
  const link = document.createElement('a');
  link.href = 'https://chatgpt.com/';
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = '打开 ChatGPT';
  note.append(' ', link);
}

function promptAction(cmd, arg) {
  if (cmd === 'practicePromptPassage') { openDrill($('#promptPassage').value); return true; }
  if (cmd === 'startPrompt') { ask(byId.get($('#promptPassage').value), 'all'); return true; }
  if (cmd === 'askFromPreview') { ask(byId.get(arg), 'all'); return true; }
  if (!['copyPrompt', 'txtPrompt', 'chatPrompt'].includes(cmd)) return false;
  const p = byId.get(promptPassageId);
  const target = $('#askTarget').value;
  const text = $('#promptPreview').value;
  rememberPrompt(p, target === 'all' ? p.blanks.map(b => String(b.n)) : [target]);
  if (cmd === 'copyPrompt') copyPrompt(text);
  if (cmd === 'txtPrompt') downloadPrompt(text, p, target, $('#askMode').value);
  if (cmd === 'chatPrompt') sendPrompt(text);
  return true;
}
