/**
 * RateForm - rate one co-passenger after a completed swap.
 * Score is required; tags and comment are optional.
 */
import { useState } from 'react';
import { ratingsApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import RatingStars from '../../components/RatingStars/RatingStars';
import ChoiceChips from '../../components/ChoiceChips/ChoiceChips';
import Input from '../../components/Input/Input';
import Button from '../../components/Button/Button';

const TAGS = [
  { value: 'polite', label: 'Polite' },
  { value: 'on-time', label: 'On time' },
  { value: 'helpful', label: 'Helpful' },
  { value: 'clean', label: 'Clean' },
  { value: 'good-samaritan', label: 'Good Samaritan' },
  { value: 'no-show', label: 'No-show' },
  { value: 'rude', label: 'Rude' },
];

export default function RateForm({ matchId, target, onRated }) {
  const [score, setScore] = useState(0);
  const [tags, setTags] = useState([]);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = {};
    if (!score) v.score = 'Choose 1 to 5 stars';
    if (tags.length > 4) v.tags = 'Pick at most 4 tags';
    if (comment.length > 300) v.comment = 'Keep it under 300 characters';
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    try {
      const result = await ratingsApi.create({ match: matchId, toUser: target.id, score, tags, comment: comment.trim() });
      onRated(target.id, result.toUser);
    } catch (err) {
      setErrors({ form: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <RatingStars label={`How was ${target.maskedName}?`} value={score} onChange={setScore} error={errors.score} />
      <ChoiceChips legend="Tags (optional)" options={TAGS} value={tags} onChange={setTags} error={errors.tags} />
      <Input
        label="Comment (optional)"
        multiline
        rows={2}
        maxLength={300}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        error={errors.comment}
        hint={`${comment.length}/300`}
      />
      {errors.form && <p className="field-error" role="alert">{errors.form}</p>}
      <Button type="submit" loading={saving}>Submit rating</Button>
    </form>
  );
}
