(function () {
  "use strict";

  if (window.location.protocol !== "file:" || !window.RABBIT_OFFLINE_ASSETS) return;

  var NativeXMLHttpRequest = window.XMLHttpRequest;
  var assets = window.RABBIT_OFFLINE_ASSETS;

  function assetName(url) {
    try {
      var pathname = new URL(url, window.location.href).pathname;
      return decodeURIComponent(pathname.substring(pathname.lastIndexOf("/") + 1));
    } catch (error) {
      return String(url).replace(/^.*[\\/]/, "").split(/[?#]/, 1)[0];
    }
  }

  function decodeBase64(value) {
    var binary = window.atob(value);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  function OfflineXMLHttpRequest() {
    this.readyState = 0;
    this.status = 0;
    this.statusText = "";
    this.responseType = "";
    this.responseText = "";
    this.response = null;
    this.responseURL = "";
    this.timeout = 0;
    this.withCredentials = false;
    this.onreadystatechange = null;
    this.onload = null;
    this.onerror = null;
    this.onabort = null;
    this.ontimeout = null;
    this._listeners = {};
    this._native = null;
    this._asset = null;
    this._aborted = false;
  }

  OfflineXMLHttpRequest.UNSENT = OfflineXMLHttpRequest.prototype.UNSENT = 0;
  OfflineXMLHttpRequest.OPENED = OfflineXMLHttpRequest.prototype.OPENED = 1;
  OfflineXMLHttpRequest.HEADERS_RECEIVED = OfflineXMLHttpRequest.prototype.HEADERS_RECEIVED = 2;
  OfflineXMLHttpRequest.LOADING = OfflineXMLHttpRequest.prototype.LOADING = 3;
  OfflineXMLHttpRequest.DONE = OfflineXMLHttpRequest.prototype.DONE = 4;

  OfflineXMLHttpRequest.prototype._emit = function (name) {
    var event = { type: name, target: this, currentTarget: this };
    var handler = this["on" + name];
    if (typeof handler === "function") handler.call(this, event);
    var listeners = this._listeners[name] || [];
    for (var i = 0; i < listeners.length; i++) listeners[i].call(this, event);
  };

  OfflineXMLHttpRequest.prototype._copyNativeState = function () {
    var native = this._native;
    this.readyState = native.readyState;
    if (native.readyState >= 2) {
      this.status = native.status;
      this.statusText = native.statusText;
    }
    if (native.readyState === 4) {
      this.responseURL = native.responseURL;
      this.response = native.response;
      if (!native.responseType || native.responseType === "text") this.responseText = native.responseText;
    }
  };

  OfflineXMLHttpRequest.prototype.open = function (method, url, async, user, password) {
    this.responseURL = new URL(String(url), window.location.href).href;
    this._asset = assets[assetName(url)] || null;
    this._aborted = false;

    if (!this._asset) {
      var self = this;
      this._native = new NativeXMLHttpRequest();
      this._native.onreadystatechange = function () { self._copyNativeState(); self._emit("readystatechange"); };
      this._native.onload = function () { self._copyNativeState(); self._emit("load"); };
      this._native.onerror = function () { self._copyNativeState(); self._emit("error"); };
      this._native.onabort = function () { self._copyNativeState(); self._emit("abort"); };
      this._native.ontimeout = function () { self._copyNativeState(); self._emit("timeout"); };
      this._native.open(method, url, async !== false, user, password);
      this.readyState = this._native.readyState;
      return;
    }

    this.readyState = 1;
    this._emit("readystatechange");
  };

  OfflineXMLHttpRequest.prototype.send = function (body) {
    if (this._native) {
      this._native.responseType = this.responseType;
      this._native.timeout = this.timeout;
      this._native.withCredentials = this.withCredentials;
      this._native.send(body);
      return;
    }

    var self = this;
    window.setTimeout(function () {
      if (self._aborted) return;
      self.readyState = 2;
      self.status = 200;
      self.statusText = "OK";
      self._emit("readystatechange");
      self.readyState = 3;
      self._emit("readystatechange");

      if (self._asset.encoding === "base64") {
        self.response = decodeBase64(self._asset.data);
        self.responseText = "";
      } else {
        self.responseText = self._asset.data;
        self.response = self.responseText;
      }

      self.readyState = 4;
      self._emit("readystatechange");
      self._emit("load");
    }, 0);
  };

  OfflineXMLHttpRequest.prototype.abort = function () {
    if (this._native) return this._native.abort();
    this._aborted = true;
    this.readyState = 0;
    this._emit("abort");
  };

  OfflineXMLHttpRequest.prototype.setRequestHeader = function (name, value) {
    if (this._native) this._native.setRequestHeader(name, value);
  };

  OfflineXMLHttpRequest.prototype.getResponseHeader = function (name) {
    if (this._native) return this._native.getResponseHeader(name);
    if (this._asset && String(name).toLowerCase() === "content-type") return this._asset.contentType;
    return null;
  };

  OfflineXMLHttpRequest.prototype.getAllResponseHeaders = function () {
    if (this._native) return this._native.getAllResponseHeaders();
    return this._asset ? "content-type: " + this._asset.contentType + "\r\n" : "";
  };

  OfflineXMLHttpRequest.prototype.overrideMimeType = function (mimeType) {
    if (this._native) this._native.overrideMimeType(mimeType);
  };

  OfflineXMLHttpRequest.prototype.addEventListener = function (name, listener) {
    (this._listeners[name] || (this._listeners[name] = [])).push(listener);
  };

  OfflineXMLHttpRequest.prototype.removeEventListener = function (name, listener) {
    var listeners = this._listeners[name] || [];
    var index = listeners.indexOf(listener);
    if (index !== -1) listeners.splice(index, 1);
  };

  window.XMLHttpRequest = OfflineXMLHttpRequest;
})();
