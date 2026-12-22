namespace MeetingRoomBooking.Application.Abstractions;

/// <summary>
/// Transaction boundary for booking writes.
/// </summary>
public interface IUnitOfWork
{
    /// <summary>
    /// Runs <paramref name="operation"/> inside a serializable transaction that holds an exclusive
    /// lock on the given room for its whole duration, then commits.
    /// </summary>
    /// <remarks>
    /// <para>
    /// This is the mechanism that makes the no-double-booking invariant hold. The implementation
    /// must take the room lock <em>before</em> <paramref name="operation"/> runs, so that a
    /// check-then-insert sequence inside the callback cannot be invalidated by a racing writer.
    /// Concurrent calls for the same room serialize; calls for different rooms do not block
    /// each other.
    /// </para>
    /// <para>
    /// Callers must not swallow exceptions thrown from inside the callback: an exception is what
    /// rolls the transaction back and releases the lock.
    /// </para>
    /// </remarks>
    /// <param name="roomId">Room whose row is locked for the duration of the transaction.</param>
    /// <param name="operation">Work to perform while the lock is held.</param>
    Task<TResult> ExecuteInRoomScopeAsync<TResult>(
        Guid roomId,
        Func<CancellationToken, Task<TResult>> operation,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Persists tracked changes. Inside <see cref="ExecuteInRoomScopeAsync{TResult}"/> this writes
    /// within the ambient transaction; the commit happens when the scope completes.
    /// </summary>
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
