/* iOS-style looping scroll wheel picker (vanilla JS, no dependencies). */
(function () {
  "use strict";

  const COPIES = 3;

  class WheelPicker {
    constructor(root, items, options) {
      options = options || {};
      this.root = root;
      this.items = items.slice();
      this.n = this.items.length;
      this.itemHeight = options.itemHeight || 48;
      this.visible = options.visibleItems || 5;
      this.onChange = options.onChange || function () {};
      this.ariaLabel = options.ariaLabel || "Выбор";
      this.value = options.value != null ? options.value : this.items[0] && this.items[0].value;
      this.index = Math.max(0, this.items.findIndex((i) => i.value === this.value));
      this.vindex = this.n + this.index;
      this._frame = null;
      this._settleTimer = null;
      this._silent = false;
      this._render();
      this._bind();
      this._apply(true);
    }

    _render() {
      const pad = ((this.visible - 1) / 2) * this.itemHeight;
      this.root.classList.add("wheel");
      this.root.style.height = this.visible * this.itemHeight + "px";
      this.root.style.setProperty("--wheel-item-h", this.itemHeight + "px");
      let list = "";
      for (let copy = 0; copy < COPIES; copy++) {
        for (let i = 0; i < this.n; i++) {
          const item = this.items[i];
          const v = copy * this.n + i;
          list +=
            '<div class="wheel-item" role="option" data-vindex="' +
            v +
            '" style="height:' +
            this.itemHeight +
            'px" aria-selected="' +
            (i === this.index) +
            '">' +
            '<span class="wi-label">' +
            item.label +
            "</span>" +
            (item.sub ? '<span class="wi-sub">' + item.sub + "</span>" : "") +
            "</div>";
        }
      }
      this.root.innerHTML =
        '<div class="wheel-scroll" tabindex="0" role="listbox" aria-label="' +
        this.ariaLabel +
        '">' +
        '<div class="wheel-pad" style="height:' + pad + 'px"></div>' +
        list +
        '<div class="wheel-pad" style="height:' + pad + 'px"></div>' +
        "</div>" +
        '<div class="wheel-highlight" aria-hidden="true"></div>' +
        '<div class="wheel-fade wheel-fade-top" aria-hidden="true"></div>' +
        '<div class="wheel-fade wheel-fade-bottom" aria-hidden="true"></div>';

      this.scroll = this.root.querySelector(".wheel-scroll");
      this.elements = Array.from(this.root.querySelectorAll(".wheel-item"));
    }

    _bind() {
      this.scroll.addEventListener("scroll", () => {
        if (this._frame) return;
        this._frame = requestAnimationFrame(() => {
          this._frame = null;
          this._update();
          this._scheduleRecenter();
        });
      });

      this.scroll.addEventListener("click", (e) => {
        const item = e.target.closest(".wheel-item");
        if (item) this.setVirtualIndex(Number(item.dataset.vindex), true);
      });

      this.scroll.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          this.setVirtualIndex(this.vindex + (e.key === "ArrowDown" ? 1 : -1), true);
        } else if (e.key === "Home") {
          e.preventDefault();
          this.setIndex(0, true);
        } else if (e.key === "End") {
          e.preventDefault();
          this.setIndex(this.n - 1, true);
        }
      });
    }

    _apply(instant) {
      const top = this.vindex * this.itemHeight;
      if (instant) this.scroll.scrollTop = top;
      else this.scroll.scrollTo({ top, behavior: "smooth" });
      this._style();
    }

    _update() {
      const vi = Math.max(
        0,
        Math.min(this.n * COPIES - 1, Math.round(this.scroll.scrollTop / this.itemHeight))
      );
      this._style();
      if (this._silent) return;
      this.vindex = vi;
      const index = vi % this.n;
      if (index !== this.index) {
        this.index = index;
        this.value = this.items[index].value;
        this.elements.forEach((el, i) =>
          el.setAttribute("aria-selected", String(i % this.n === index))
        );
        this.onChange(this.value, this.items[index]);
      }
    }

    _scheduleRecenter() {
      clearTimeout(this._settleTimer);
      this._settleTimer = setTimeout(() => {
        const vi = Math.round(this.scroll.scrollTop / this.itemHeight);
        if (vi < this.n || vi >= 2 * this.n) {
          const target = this.n + (vi % this.n);
          this._silent = true;
          this.scroll.scrollTop = target * this.itemHeight;
          this.vindex = target;
          this._style();
          requestAnimationFrame(() => {
            this._silent = false;
          });
        }
      }, 140);
    }

    _style() {
      const pos = this.scroll.scrollTop / this.itemHeight;
      this.elements.forEach((el, i) => {
        const d = i - pos;
        const abs = Math.abs(d);
        const scale = Math.max(0.82, 1 - abs * 0.08);
        const opacity = Math.max(0.22, 1 - abs * 0.3);
        const rotate = Math.max(-28, Math.min(28, -d * 12));
        el.style.transform = "perspective(600px) rotateX(" + rotate + "deg) scale(" + scale + ")";
        el.style.opacity = opacity;
      });
    }

    setVirtualIndex(v, smooth) {
      const clamped = Math.max(0, Math.min(this.n * COPIES - 1, v));
      const index = clamped % this.n;
      this.vindex = clamped;
      this.index = index;
      this.value = this.items[index].value;
      this.elements.forEach((el, i) => el.setAttribute("aria-selected", String(i % this.n === index)));
      this._apply(!smooth);
      this.onChange(this.value, this.items[index]);
    }

    setIndex(index, smooth) {
      const target = Math.max(0, Math.min(this.n - 1, index));
      if (smooth) {
        // choose the equivalent copy closest to the current position
        const candidates = [target, this.n + target, 2 * this.n + target];
        let best = candidates[0];
        for (const c of candidates) if (Math.abs(c - this.vindex) < Math.abs(best - this.vindex)) best = c;
        this.setVirtualIndex(best, true);
      } else {
        this.setVirtualIndex(this.n + target, false);
      }
    }

    setValue(value, smooth) {
      const index = this.items.findIndex((i) => i.value === value);
      if (index >= 0) this.setIndex(index, smooth);
    }

    getValue() {
      return this.value;
    }
  }

  window.WheelPicker = WheelPicker;
})();
