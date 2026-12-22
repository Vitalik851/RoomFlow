namespace MeetingRoomBooking.Domain.Common;

/// <summary>
/// Base class for entities identified by a surrogate <see cref="Guid"/> key.
/// </summary>
public abstract class BaseEntity
{
    public Guid Id { get; protected set; } = Guid.NewGuid();

    public override bool Equals(object? obj) =>
        obj is BaseEntity other
        && other.GetType() == GetType()
        && other.Id == Id
        && Id != Guid.Empty;

    public override int GetHashCode() => HashCode.Combine(GetType(), Id);
}
