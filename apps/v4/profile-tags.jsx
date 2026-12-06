import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchFeaturedTags } from 'mastodon/actions/featured_tags';
import { TagLinks } from '../adapter-backfill/profile-sections';

export default function ProfileTags({ account }) {
  const id = account.get('id');
  const dispatch = useDispatch();
  const tags = useSelector(state => state.getIn(['user_lists', 'featured_tags', id, 'items']));
  useEffect(() => { dispatch(fetchFeaturedTags(id)); }, [dispatch, id]);
  return <TagLinks acct={account.get('acct')} names={tags?.map(tag => tag.get('name')).toArray()} />;
}
