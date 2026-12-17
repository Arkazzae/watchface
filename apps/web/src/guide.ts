// The guide's commands: a switch between Windows and macOS or Linux, set to the visitor's
// system, and a copy button for each command. Without JavaScript both lists stay visible.

type Os = 'windows' | 'unix';

function guessOs(): Os {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? navigator.platform ?? '';
  return /win/i.test(platform) ? 'windows' : 'unix';
}

export function initGuide(root: HTMLElement) {
  const blocks = [...root.querySelectorAll<HTMLElement>('.commands')];
  if (!blocks.length) return;
  const copyTemplate = document.getElementById('copy-button') as HTMLTemplateElement | null;
  const switches: HTMLButtonElement[] = [];

  const choose = (os: Os) => {
    for (const b of blocks) b.dataset.show = os;
    for (const s of switches) s.setAttribute('aria-pressed', String(s.value === os));
  };

  for (const block of blocks) {
    const bar = document.createElement('div');
    bar.className = 'os-switch';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Your computer');
    for (const os of block.querySelectorAll<HTMLElement>('.os')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.value = os.dataset.os as Os;
      b.textContent = os.querySelector('.os-name')?.textContent ?? '';
      b.addEventListener('click', () => choose(b.value as Os));
      bar.append(b);
      switches.push(b);
    }
    block.prepend(bar);

    for (const li of block.querySelectorAll<HTMLElement>('.cmd-list li')) {
      const code = li.querySelector('code');
      const button = copyTemplate?.content.firstElementChild?.cloneNode(true) as HTMLButtonElement | undefined;
      if (!code || !button) continue;
      const label = button.querySelector<HTMLElement>('[data-label]');
      button.setAttribute('aria-label', `Copy ${code.textContent}`);
      let reset = 0;
      button.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(code.textContent ?? '');
        } catch {
          getSelection()?.selectAllChildren(code);
          return;
        }
        button.classList.add('is-done');
        if (label) label.textContent = 'Copied';
        clearTimeout(reset);
        reset = window.setTimeout(() => {
          button.classList.remove('is-done');
          if (label) label.textContent = 'Copy';
        }, 1600);
      });
      li.append(button);
    }
  }
  choose(guessOs());
}
