import React from 'react';
import ReactDOM from 'react-dom';
const positions = new Map();
// The upstream router-scroll fork targeted router v4 but was not published.
// Keep each original scrollable child intact and restore its recorded position.
export class ScrollContainer extends React.Component {
  componentDidMount() {
    this.node = ReactDOM.findDOMNode(this);
    this.node.scrollTop = positions.get(this.props.scrollKey) || 0;
    this.record = () => positions.set(this.props.scrollKey, this.node.scrollTop);
    this.node.addEventListener('scroll', this.record, {passive:true});
  }
  componentWillUnmount() { this.record(); this.node.removeEventListener('scroll', this.record); }
  render() { return React.Children.only(this.props.children); }
}
