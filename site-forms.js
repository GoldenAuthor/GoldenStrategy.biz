/* =========================================================================
   SITE FORMS  ::  CONTACT AND BOOKING
   Built 2026-12-16 by Hawkins Tech Consulting

   WHAT THIS DOES
   Builds the contact and booking forms, and sends each submission to
   Tiffany's inbox through Web3Forms. It runs wherever a page contains
   <div data-site-form="contact">, which is:
     - Book Tiffany booking form   (index.html, About.html)
     - Contact page                (contact.html)
     - Private Care Intelligence   (private-care-intelligence.html)

   Each slot carries a data-site-form-page label, which is included in the
   email so Tiffany can tell at a glance which page an enquiry came from.

   NOT HANDLED HERE
   The email signup forms on the book popup, book bonus page and masterclass
   waitlist are Podia's own HTML, written directly into those pages. They
   post straight to Podia and need no JavaScript at all. They share the
   styling in site-forms.css. Look for PODIA EMAIL FORM in those files.

   HISTORY, AND WHY IT IS BUILT THIS WAY
   Every form on this site used to be a Kajabi embed. When that account was
   closed the embeds began redirecting to an "inactive" page, and all six
   forms silently rendered as empty boxes while the headings and privacy
   copy around them still displayed. Nobody could contact Tiffany through
   her website, and nothing on the page indicated anything was wrong.

   These replacements avoid repeating that. The Podia forms are plain HTML
   that works even if JavaScript fails, and this file refuses to submit and
   shows a notice if its endpoint is ever cleared, rather than appearing to
   work while losing enquiries.

   TO CHANGE WHERE ENQUIRIES GO
   Generate a new access key at web3forms.com under the address that should
   receive them, and replace ACCESS_KEY below. Nothing else needs to change.

   RELATED
   booking-form.js is the old Kajabi mount and no longer runs. Its container
   on index.html and About.html is renamed data-booking-form-disabled so it
   finds nothing to mount and makes no request.
   ========================================================================= */

(function (window, document) {
  "use strict";

  /* ----------------------------------------------------------------------
     Web3Forms relays each submission straight to Tiffany's inbox. The access
     key is hers, supplied 2026-12-16. It is meant to sit in the page source:
     it only permits sending to her form and cannot be used to read anything.
     To change the destination address, generate a new key at web3forms.com.
     ---------------------------------------------------------------------- */
  var FORM_ENDPOINT = "https://api.web3forms.com/submit";
  var ACCESS_KEY = "a6cd14bf-7d23-459c-a9fd-672d31edc4d5";

  var IS_CONFIGURED =
    FORM_ENDPOINT.indexOf("http") === 0 && ACCESS_KEY.indexOf("-") > 0;

  /* Two field sets.
     "contact" is the general enquiry form, used by the booking panel on the
     home page and by the contact and private care pages.
     "book" is the Reader Resource Guide activation inside the book popup.
     Its four fields are specified in Tiffany's "Book Order Pop Up" document,
     Version 2, under FORM. "Where did you get your copy?" is deliberately a
     free text field: the retailer and event options are validated privately
     rather than listed on the page. */
  var FIELD_SETS = {
    contact: [
      { name: "name", label: "Your name", type: "text", required: true, autocomplete: "name" },
      { name: "email", label: "Email", type: "email", required: true, autocomplete: "email" },
      { name: "organization", label: "Organization (optional)", type: "text", required: false, autocomplete: "organization" },
      { name: "message", label: "How I can help", type: "textarea", required: true }
    ],
    book: [
      { name: "first_name", label: "First name", type: "text", required: true, autocomplete: "given-name" },
      { name: "email", label: "Email address", type: "email", required: true, autocomplete: "email" },
      { name: "purchase_source", label: "Where did you get your copy?", type: "text", required: true },
      { name: "order_number", label: "Order / Receipt / Verification #", type: "text", required: true }
    ]
  };

  var SUBJECTS = {
    contact: "New enquiry from goldenstrategy.biz",
    book: "Reader Resource Guide activation from goldenstrategy.biz"
  };

  var DONE_TEXT = {
    contact: "Thank you. Your message is on its way and Tiffany will be in touch.",
    book: "Thank you. Your copy is being verified and your Reader Resource Guide will follow by email."
  };

  function el(tag, cls, attrs) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    return node;
  }

  function buildField(spec, uid) {
    var wrap = el("div", "site-form__field");
    var id = uid + "-" + spec.name;

    var label = el("label", "site-form__label", { "for": id });
    label.textContent = spec.label;
    wrap.appendChild(label);

    var input;
    if (spec.type === "textarea") {
      input = el("textarea", "site-form__textarea", { id: id, name: spec.name, rows: "4" });
    } else {
      input = el("input", "site-form__input", { id: id, name: spec.name, type: spec.type });
    }
    if (spec.required) input.setAttribute("required", "required");
    if (spec.autocomplete) input.setAttribute("autocomplete", spec.autocomplete);
    wrap.appendChild(input);

    var error = el("p", "site-form__error");
    error.textContent = spec.type === "email"
      ? "Please enter a valid email address."
      : "Please fill this in.";
    wrap.appendChild(error);

    return wrap;
  }

  function validate(form) {
    var ok = true;
    var controls = form.querySelectorAll(".site-form__input, .site-form__textarea");
    Array.prototype.forEach.call(controls, function (c) {
      var error = c.parentNode.querySelector(".site-form__error");
      var bad = c.hasAttribute("required") && !c.value.trim();
      if (!bad && c.type === "email" && c.value.trim()) {
        bad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value.trim());
      }
      c.setAttribute("aria-invalid", bad ? "true" : "false");
      if (error) error.classList.toggle("is-visible", bad);
      if (bad) ok = false;
    });
    return ok;
  }

  function build(slot, index) {
    /* Guard: the booking panel builds its own slot the moment it mounts, and
       init() may also reach that slot. Whichever runs first wins. */
    if (slot.getAttribute("data-site-form-built") === "1") return;
    slot.setAttribute("data-site-form-built", "1");

    var kind = slot.getAttribute("data-site-form") === "book" ? "book" : "contact";
    var fields = FIELD_SETS[kind];
    var uid = kind + "-" + (index || 0);
    var buttonText = slot.getAttribute("data-site-form-button") || "Send";
    var form = el("form", "site-form", { novalidate: "novalidate" });

    if (!IS_CONFIGURED) {
      var notice = el("p", "site-form__notice");
      notice.textContent = "Preview only, not yet connected";
      form.appendChild(notice);
    }

    fields.forEach(function (spec) { form.appendChild(buildField(spec, uid)); });

    /* Honeypot. "botcheck" is the name Web3Forms recognises, so a filled-in
       value is rejected at their end as well as here, and it never appears
       in the email Tiffany receives. */
    var trap = el("div", "site-form__trap", { "aria-hidden": "true" });
    var trapInput = el("input", "", { type: "text", name: "botcheck", tabindex: "-1", autocomplete: "off" });
    trap.appendChild(trapInput);
    form.appendChild(trap);

    var button = el("button", "site-form__button", { type: "submit" });
    button.textContent = buttonText;
    form.appendChild(button);

    var status = el("p", "site-form__status");
    form.appendChild(status);

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      status.textContent = "";
      status.className = "site-form__status";

      if (trapInput.value) return; /* bot */
      if (!validate(form)) return;

      if (!IS_CONFIGURED) {
        status.textContent = "This form is not connected yet, so nothing was sent.";
        return;
      }

      button.disabled = true;
      button.textContent = "Sending...";

      var payload = new FormData(form);
      payload.append("access_key", ACCESS_KEY);
      payload.append("subject", SUBJECTS[kind]);
      payload.append("from_name", "Golden Strategy website");
      payload.append("Page", slot.getAttribute("data-site-form-page") || document.title);

      fetch(FORM_ENDPOINT, {
        method: "POST",
        body: payload,
        headers: { Accept: "application/json" }
      })
        .then(function (res) {
          if (!res.ok) throw new Error("Request failed");
          Array.prototype.forEach.call(
            form.querySelectorAll(".site-form__field"),
            function (f) { f.style.display = "none"; }
          );
          button.style.display = "none";
          status.className = "site-form__status site-form__status--ok";
          status.textContent = DONE_TEXT[kind];
        })
        .catch(function () {
          button.disabled = false;
          button.textContent = buttonText;
          status.textContent =
            "Something went wrong sending that. Please email tiffany@goldenstrategy.biz directly.";
        });
    });

    slot.appendChild(form);
  }

  function init() {
    var slots = document.querySelectorAll("[data-site-form]");
    if (!slots.length) return;
    if (!IS_CONFIGURED && window.console && console.warn) {
      console.warn(
        "[site-form] FORM_ENDPOINT is not set in site-forms.js, so the " +
        "contact forms render for preview but will not submit. The Podia " +
        "email capture forms are separate and are live."
      );
    }
    Array.prototype.forEach.call(slots, build);
  }

  /* booking-form.js builds its own slot as soon as its panel mounts, so the
     API is published before init runs. */
  window.GoldenSiteForms = { build: build, init: init };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
