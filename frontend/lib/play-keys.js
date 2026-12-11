// Character shortcuts are deliberate play, never text-entry side effects.
export function ignorePlayKey(event) {
  return event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.repeat ||
    event.ctrlKey || event.metaKey || event.altKey ||
    event.composedPath().some(node => node?.isContentEditable ||
      node?.matches?.('input, textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"])')) ||
    document.documentElement.dataset.playKeys !== 'on';
}
