import React from 'react';
import ServerLink from './server-link';
export default function ServerEmbed({onClose}) {
  return <div className="modal-root__modal embed-modal">
    <h4>Embed post</h4>
    <div className="embed-modal__container">
      <p>Open the post on your server to generate its embed code.</p>
      <p><ServerLink path="/" /></p>
      <button className="button" onClick={onClose}>Close</button>
    </div>
  </div>;
}
