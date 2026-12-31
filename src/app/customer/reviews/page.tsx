'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useReviewNotice } from '@/hooks/use-review-notice';
import { orderReference } from '@/lib/order-reference';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMyReviews, useUpdateReview } from '@/hooks/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import Link from 'next/link';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  Star, StarOff, MessageSquare, Edit, Plus,
  Store, Package
} from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { toast } from 'sonner';

export default function CustomerReviewsPage() {
  const reviewId = useSearchParams()?.get('reviewId') ?? undefined;
  return <CustomerReviews key={reviewId || 'list'} reviewId={reviewId} />;
}

function CustomerReviews({ reviewId }: { reviewId?: string }) {
  const [page,setPage]=useState(1);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    storeRating: 5,
    itemRatings: [] as Array<{ itemId: string; rating: number; comment?: string }>,
    comment: '',
  });

  const {data: reviewsData,isLoading,isError,refetch}=useMyReviews({reviewId,page,limit:20});
  const updateMutation = useUpdateReview();
  const reviews = (reviewsData?.data || []).map(r=>({...r,id:r._id || r.id}));

  useReviewNotice(reviews[0]?.id);
  const handleUpdateReview = async () => {
    if (!selectedReview) return;
    
    try {
      await updateMutation.mutateAsync({
        id: selectedReview.id,
        data: {
          storeRating: editForm.storeRating,
          storeComment: editForm.comment,
        },
      });
      toast.success('Review updated successfully');
      setEditDialogOpen(false);
      setSelectedReview(null);
      setEditForm({ storeRating: 5, itemRatings: [], comment: '' });
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to update review');
    }
  };


  const renderStars = (rating: number, size: 'sm' | 'md' | 'lg' = 'md') => {
    const sizeClass = size === 'sm' ? 'w-3 h-3' : size === 'lg' ? 'w-6 h-6' : 'w-4 h-4';
    return (
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${sizeClass} ${
              star <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'
            }`}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6 ">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">My Reviews</h1>
          <p className="text-gray-600 mt-2 text-sm">Your ratings and replies from Tommalu</p>
        </div>
        {reviewId ? <Link className="inline-flex min-h-11 items-center font-bold text-orange-800" href="/customer/reviews">← All my reviews</Link>
          : <Link className="font-semibold text-orange-700 underline" href="/customer/orders">Review a delivered order</Link>}
      </div>

      {/* Reviews List */}
      <Card>
        <CardHeader className="p-3 sm:p-5">
          <CardTitle className="text-lg sm:text-xl">
            {reviewsData?.total ?? 0} {reviewsData?.total === 1 ? 'review' : 'reviews'}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-3 pb-3 sm:px-5 sm:pb-5">
          {isError ? <Button onClick={()=>refetch()}>Retry loading reviews</Button> : isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-32 w-full" />
              ))}
            </div>
          ) : reviews.length > 0 ? (
            <div className="space-y-4">
              {reviews.map((review: any) => (
                <div
                  key={review.id}
                  className="min-w-0 rounded-2xl border border-stone-200 p-3 [overflow-wrap:anywhere] sm:p-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-start gap-3 mb-2">
                        <div className="hidden rounded-lg bg-orange-50 p-2 text-orange-700 sm:block">
                          <MessageSquare className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-2">
                            <h3 className="font-semibold text-base sm:text-lg">
                              {review.storeId?.storeName || 'Store'}
                            </h3>
                            <Badge variant={review.status === 'active' ? 'default' : 'secondary'}>
                              {review.status}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 mb-2">
                            {renderStars(review.storeRating)}
                            <span className="text-sm text-gray-600">
                              {review.storeRating} / 5
                            </span>
                          </div>
                          {review.deliveryRating > 0 && <p className="text-sm">Delivery {review.deliveryRating} / 5</p>}
                          {review.deliveryComment && <p className="text-sm">{review.deliveryComment}</p>}
                          {review.itemRatings?.map((i:any)=><p className="text-sm" key={i._id || i.menuItemId}>{i.itemName} · {i.rating} / 5 {i.comment}</p>)}
                          {review.storeComment && (
                            <p className="text-sm text-gray-700 mb-2">{review.storeComment}</p>
                          )}
                          <div className="flex flex-wrap gap-2 text-xs text-stone-600">
                            <span>
                              Order #{orderReference(review.orderId)}
                            </span>
                            <span>•</span>
                            <span>{new Date(review.createdAt).toLocaleDateString('en-IN', {timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'})}</span>
                            {review.storeResponse?.response && (
                              <>
                                <span>•</span>
                                <span className="text-blue-600">Store responded</span>
                              </>
                            )}
                          </div>
                          {review.adminReply?.text && (
                            <section className="mt-3 rounded-xl bg-orange-50 p-3">
                              <h3 className="mb-1 text-sm font-bold text-orange-900">Tommalu replied</h3>
                              <p dir="auto" className="whitespace-pre-wrap text-sm leading-6 text-stone-800">{review.adminReply.text}</p>
                              <p className="mt-2 text-xs text-stone-600">{new Date(review.adminReply.repliedAt).toLocaleString('en-IN', {
                                timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
                              })}</p>
                            </section>
                          )}
                          {review.storeResponse?.response && (
                            <div className="mt-2 p-3 bg-blue-50 rounded-lg">
                              <p className="text-xs font-medium text-blue-800 mb-1">Store response</p>
                              <p className="text-sm text-blue-700">{review.storeResponse.response}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      {review.status==='active' && new Date(review.editableUntil).getTime()>Date.now() && <Dialog open={editDialogOpen && selectedReview?.id === review.id} onOpenChange={(open) => {
                        setEditDialogOpen(open);
                        if (open) {
                          setSelectedReview(review);
                          setEditForm({
                            storeRating: review.storeRating,
                            itemRatings: review.itemRatings || [],
                            comment: review.storeComment || '',
                          });
                        } else {
                          setSelectedReview(null);
                        }
                      }}>
                        <DialogTrigger asChild>
                          <Button size="sm" variant="outline" onClick={() => setSelectedReview(review)}>
                            <Edit className="w-4 h-4 mr-2" />
                            Edit
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-2xl">
                          <DialogHeader>
                            <DialogTitle>Edit Review</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 mt-4">
                            <div>
                              <Label>Store Rating</Label>
                              <div className="flex items-center gap-2 mt-2">
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <button
                                    key={star}
                                    type="button"
                                    onClick={() => setEditForm({ ...editForm, storeRating: star })}
                                    className="focus:outline-none"
                                  >
                                    <Star
                                      className={`w-6 h-6 ${
                                        star <= editForm.storeRating
                                          ? 'fill-yellow-400 text-yellow-400'
                                          : 'text-gray-300'
                                      }`}
                                    />
                                  </button>
                                ))}
                                <span className="ml-2 text-sm text-gray-600">
                                  {editForm.storeRating} / 5
                                </span>
                              </div>
                            </div>
                            <div>
                              <Label htmlFor="editComment">Comment</Label>
                              <Textarea
                                id="editComment"
                                value={editForm.comment}
                                onChange={(e) => setEditForm({ ...editForm, comment: e.target.value })}
                                placeholder="Update your review..."
                                className="mt-1"
                                rows={4}
                              />
                            </div>
                            <div className="flex gap-2 justify-end">
                              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                                Cancel
                              </Button>
                              <Button
                                onClick={handleUpdateReview}
                                disabled={updateMutation.isPending}
                              >
                                {updateMutation.isPending ? (
                                  <>
                                    <Spinner size="sm" className="mr-2" />
                                    Updating...
                                  </>
                                ) : (
                                  'Update Review'
                                )}
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-gray-500">
              <MessageSquare className="w-12 h-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">{reviewId ? 'This review is unavailable for this account.' : 'No reviews yet'}</p>
              {!reviewId && <p className="text-xs text-gray-400 mt-1">Write your first review after placing an order</p>}
            </div>
          )}
          {(reviewsData?.pagination?.totalPages || 0)>1 && <div className="mt-4 flex items-center gap-4">
            <Button disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</Button>
            <span>{page} / {reviewsData?.pagination.totalPages}</span>
            <Button disabled={page>=(reviewsData?.pagination.totalPages || 1)} onClick={()=>setPage(p=>p+1)}>Next</Button>
          </div>}
        </CardContent>
      </Card>
    </div>
  );
}

