#!/bin/zsh
# lockrun.sh <command> [args...]: the Mac has neither flock nor /usr/bin/lockf, so the lock is flock(2) taken by perl on
# ~/crafter.lock (the file stays, nothing is deleted); the command then runs under `nice -n 10`. One run at a time.
exec /usr/bin/perl -MFcntl=:flock -e '$^F = 255; open(my $f, ">>", shift) or die $!; flock($f, LOCK_EX) or die $!; exec { $ARGV[0] } @ARGV or die $!' "$HOME/crafter.lock" nice -n 10 "$@"
