using System.Data;
using MeetingRoomBooking.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace MeetingRoomBooking.Infrastructure.Persistence;

/// <inheritdoc />
public sealed class UnitOfWork : IUnitOfWork
{
    private readonly ApplicationDbContext _db;

    public UnitOfWork(ApplicationDbContext db) => _db = db;

    /// <inheritdoc />
    /// <remarks>
    /// <para>
    /// Takes a row-level update lock on the room row with <c>FOR UPDATE</c> as the first statement
    /// of the transaction. In PostgreSQL, <c>FOR UPDATE</c> acquires an exclusive row lock that
    /// makes concurrent writers queue rather than race, and holds it until commit or rollback.
    /// Together they turn the room row into a mutex scoped to exactly one room.
    /// </para>
    /// <para>
    /// Because the lock is taken before <paramref name="operation"/> runs, the check-then-insert
    /// sequence inside the callback is atomic with respect to other bookings for the same room: any
    /// competing writer for that room is parked on the room row and cannot have uncommitted inserts
    /// in flight.
    /// </para>
    /// <para>
    /// <strong>Isolation is deliberately READ COMMITTED, not SERIALIZABLE.</strong> The room lock
    /// already supplies the mutual exclusion the invariant needs, and under READ COMMITTED each
    /// statement sees the latest committed rows once the lock is acquired, so bookings for
    /// different rooms proceed in parallel without serialization failures.
    /// </para>
    /// <para>
    /// The whole transaction runs through the provider's execution strategy so transient database
    /// faults replay it as a unit.
    /// </para>
    /// </remarks>
    public async Task<TResult> ExecuteInRoomScopeAsync<TResult>(
        Guid roomId,
        Func<CancellationToken, Task<TResult>> operation,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(operation);

        // A retrying execution strategy refuses to run a user-initiated transaction unless the whole
        // transaction is wrapped in the strategy, so that a retry replays it from the beginning.
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _db.Database
                .BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken)
                .ConfigureAwait(false);

            // Take the room lock first. Any other request booking this room blocks here until we
            // commit or roll back.
            await _db.Database
                .ExecuteSqlAsync(
                    $"SELECT 1 FROM \"Rooms\" WHERE \"Id\" = {roomId} FOR UPDATE",
                    cancellationToken)
                .ConfigureAwait(false);

            var result = await operation(cancellationToken).ConfigureAwait(false);

            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);

            return result;
        }).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
        _db.SaveChangesAsync(cancellationToken);
}
