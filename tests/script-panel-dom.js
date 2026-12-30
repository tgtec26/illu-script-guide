// CEP 없이 패널의 실제 이벤트 핸들러와 행 재사용을 확인하는 최소 DOM.
module.exports = function panelDOM(elements) {
    function element(tagName) {
        let text = '';
        return {
            tagName, style: {}, children: [], scrollTop: 0,
            setAttribute(key, value) { this[key] = value; },
            appendChild(child) { this.children.push(child); return child; },
            insertBefore(child, next) {
                const i = this.children.indexOf(next);
                this.children.splice(i < 0 ? 0 : i, 0, child);
            },
            get firstChild() { return this.children[0] || null; },
            set innerHTML(html) { this.children = [element('svg')]; },
            set textContent(value) { text = String(value); this.children.length = 0; },
            get textContent() { return text + this.children.map(c => c.textContent).join(''); },
            querySelectorAll(selector) {
                const classes = selector.split(', ').map(s => s.slice(1));
                return this.children.flatMap(c => {
                    const matches = (c.className || '').split(' ').some(s => classes.includes(s));
                    return [...(matches ? [c] : []), ...c.querySelectorAll(selector)];
                });
            },
            querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
            focus() { elements.focused = this; },
            scrollIntoView() {},
            contains(other) { return this === other || this.children.some(c => c.contains(other)); }
        };
    }
    return {documentElement: {}, createElement: element,
        getElementById(id) { return elements[id] || (elements[id] = element()); }};
};
